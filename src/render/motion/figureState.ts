import { zoneOf } from '../../sim/zones';
import type { Match, Side } from '../../sim/types';
import { solvePose, type Pose, type SegmentId, type Vec } from '../skeleton';
import { Dangle } from './dangle';
import { bloodDrops } from '../fx';

/** Was man einem Kämpfer gerade ansieht – nur fürs Bild, alles 0..1 (sway −1..1). */
export interface FigureState {
  /** Anstrengung: eigener Schlag, Griff, Pummeln, Submission als Angreifer. */
  effort: number;
  /** Schmerz nach Treffern und in der Submission. */
  pain: number;
  /** Benommenheit (folgt dem Kampfwert weich). */
  daze: number;
  /** Erschöpfung ab halber Ausdauer. */
  tired: number;
  /** Angespannte Glieder. */
  tense: { armN: number; armF: number; legN: number; legF: number };
  /** Bauch gibt nach einem Körpertreffer nach. */
  dent: number;
  /** Bein gibt nach einem Lowkick nach. */
  legDent: number;
  /** Getroffene Beinstelle leuchtet rot auf. */
  legFlare: number;
  /** Gesicht leuchtet nach einem Kopftreffer auf. */
  faceFlare: number;
  /** Rötung der Unterarme vom Blocken. */
  arms: number;
  /** Bewegung des Beckens in Blickrichtung (Kleidung schwingt dagegen). */
  sway: number;
  /** Wie schnell die Oberschenkel gerade schwingen [vorn, hinten]. */
  kick: [number, number];
  /** K.o.: Augen zu. */
  ko: boolean;
  /** Pendelwinkel (Bogenmaß, positiv = nach rechts im Bild) von Pferdeschwanz und Gürtelenden. */
  swing: { hair: number; belt: number };
  /** Gesicht nach einem harten Kopftreffer: −1..1, gedämpfte Schwingung (positiv = gestaucht). */
  squash: number;
  /** Blut des Gegners an Fäusten und Füßen (0..1), verblasst sehr langsam. */
  gore: { handN: number; handF: number; footN: number; footF: number };
}

export const NEUTRAL: FigureState = {
  effort: 0, pain: 0, daze: 0, tired: 0,
  tense: { armN: 0, armF: 0, legN: 0, legF: 0 },
  dent: 0, legDent: 0, legFlare: 0, faceFlare: 0, arms: 0,
  sway: 0, kick: [0, 0], ko: false, swing: { hair: 0, belt: 0 }, squash: 0,
  gore: { handN: 0, handF: 0, footN: 0, footF: 0 },
};

type GoreKey = keyof FigureState['gore'];
/** Welches Glied das Blut abbekommt, je schlagendem Segment. */
const GORE_OF: Partial<Record<SegmentId, GoreKey>> = {
  uArmN: 'handN', fArmN: 'handN', uArmF: 'handF', fArmF: 'handF',
  thighN: 'footN', shinN: 'footN', thighF: 'footF', shinF: 'footF',
};
const GORE_PER_HIT = 0.5;
const GORE_FALL = 0.0002;

/** Nach so vielen Ticks ist das Gesicht wieder ruhig. */
const SQUASH_TICKS = 40;
/** Stärke, ab der ein Kopftreffer voll staucht. */
const SQUASH_FULL = 8;

/** Gedämpfte Schwingung des Gesichts `t` Ticks nach einem Kopftreffer mit Amplitude `amp`. */
export function squashAt(amp: number, t: number): number {
  if (t >= SQUASH_TICKS || amp === 0) return 0;
  return amp * Math.exp(-t / 7) * Math.cos(0.9 * t);
}

type Limb = keyof FigureState['tense'];

const LIMB_OF: Record<string, Limb> = {
  uArmN: 'armN', fArmN: 'armN', uArmF: 'armF', fArmF: 'armF',
  thighN: 'legN', shinN: 'legN', thighF: 'legF', shinF: 'legF',
};

const EFFORT_RISE = 0.25;
const EFFORT_FALL = 0.08;
const TENSE_STEP = 0.25;
const PAIN_FALL = 0.03;
const DENT_FALL = 0.1;
const LEG_FLARE_FALL = 1 / 90;
const FACE_FLARE_FALL = 1 / 60;
const ARMS_PER_BLOCK = 0.06;
const ARMS_FALL = 0.0004;
const DAZE_FOLLOW = 0.15;
const SWAY_FOLLOW = 0.2;
/** So viele Pixel je Tick gelten als volle Bewegung. */
const SWAY_FULL = 4;
/** So viele Grad je Tick gelten als voller Beinschwung. */
const KICK_FULL = 20;
const PUMMEL_TICKS = 10;
/** Bewegt sich ein Aufhängepunkt weiter als so viele px in einem Bild, ist es ein Sprung, kein Schwung. */
const DANGLE_JUMP = 40;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** Abklingen ohne Rundungsrest: unter 1e-6 ist es 0. */
const fall = (v: number, step: number) => (v - step < 1e-6 ? 0 : v - step);
const toward = (v: number, goal: number, step: number) => (v < goal ? Math.min(goal, v + step) : Math.max(goal, v - step));
const angleDelta = (a: number, b: number) => Math.abs(((((b - a) % 360) + 540) % 360) - 180);

function fresh(): FigureState {
  return { ...NEUTRAL, tense: { ...NEUTRAL.tense }, kick: [0, 0], swing: { hair: 0, belt: 0 }, gore: { ...NEUTRAL.gore } };
}

/** Die gezeigte Lage einer Figur, aus der Bewegung und Schwung abgelesen werden. */
export interface ShownFigure {
  side: Side;
  pose: Pose;
  ax: number;
  mirror: 1 | -1;
}

/** Hält den Bild-Zustand beider Kämpfer und schreibt ihn je Tick fort. */
export class FigureStates {
  private s: [FigureState, FigureState] = [fresh(), fresh()];
  private last: Match | null = null;
  /** Tick, dessen Ereignisse schon gezählt sind (in der Pause und nach Kampfende bleibt m.tick stehen). */
  private seenTick = -1;
  private prev: (ShownFigure | null)[] = [null, null];
  /** Pendel je Kämpfer [Haar, Gürtel] und die letzten Aufhängepunkte (Kopf, Becken) samt Geschwindigkeit. */
  private dangles = [[new Dangle(), new Dangle()], [new Dangle(), new Dangle()]];
  private pivots: ({ p: Vec; v: Vec }[] | null)[] = [null, null];
  /** Stauchung je Kämpfer: Amplitude und Ticks seit dem Kopftreffer. */
  private squash = [{ amp: 0, t: SQUASH_TICKS }, { amp: 0, t: SQUASH_TICKS }];

  /**
   * `limbs`: welches Glied gerade schlägt (aus `strikeLimb`), sonst null.
   * Gibt die Zustände zurück (dieselben Objekte, bitte nicht verändern).
   */
  update(m: Match, shown: ShownFigure[], limbs: [SegmentId | null, SegmentId | null]): [FigureState, FigureState] {
    if (m !== this.last) {
      this.s = [fresh(), fresh()];
      this.prev = [null, null];
      this.dangles = [[new Dangle(), new Dangle()], [new Dangle(), new Dangle()]];
      this.pivots = [null, null];
      this.squash = [{ amp: 0, t: SQUASH_TICKS }, { amp: 0, t: SQUASH_TICKS }];
      this.last = m;
      this.seenTick = -1;
    }
    const newTick = m.tick !== this.seenTick;
    this.seenTick = m.tick;
    const ko = m.phase === 'over' && m.result && (m.result.method === 'KO' || m.result.method === 'TKO') ? m.result.winner : null;
    // erst abklingen lassen, dann setzen die Treffer dieses Ticks neu
    for (const s of this.s) {
      s.pain = fall(s.pain, PAIN_FALL);
      s.dent = fall(s.dent, DENT_FALL);
      s.legDent = fall(s.legDent, DENT_FALL);
      s.legFlare = fall(s.legFlare, LEG_FLARE_FALL);
      s.faceFlare = fall(s.faceFlare, FACE_FLARE_FALL);
      s.arms = fall(s.arms, ARMS_FALL);
      for (const k of Object.keys(s.gore) as GoreKey[]) s.gore[k] = fall(s.gore[k], GORE_FALL);
    }
    if (newTick) for (const q of this.squash) q.t = Math.min(SQUASH_TICKS, q.t + 1);
    const hits: [number, number] = [0, 0];
    for (const e of newTick ? m.events : []) {
      if (e.side === undefined) continue;
      const def = (1 - e.side) as Side;
      const s = this.s[def];
      if (e.type === 'block') {
        s.arms = Math.min(1, s.arms + ARMS_PER_BLOCK);
        continue;
      }
      if (e.type !== 'hit' && e.type !== 'counter' && e.type !== 'groundHit') continue;
      hits[def] = Math.max(hits[def], Math.min(1, 0.45 + (e.strength ?? 0) / 40));
      const by = m.fighters[e.side].action;
      const zone = e.type === 'groundHit' || by.kind !== 'strike' ? 'head' : zoneOf(by.move);
      if (zone === 'body') s.dent = 1;
      else if (zone === 'leg') {
        s.legDent = 1;
        s.legFlare = 1;
      } else {
        s.faceFlare = 1;
        // Faust oder Fuß nimmt Blut mit, wenn der Gegner blutet (offener Cut oder sehr harter Treffer)
        const limb = limbs[e.side];
        const key = limb ? GORE_OF[limb] : undefined;
        const bleeds = m.fighters[def].cut > 0 || bloodDrops(e.strength ?? 0, e.type === 'counter') > 0;
        if (e.type !== 'groundHit' && by.kind === 'strike' && (by.move.kind === 'punch' || by.move.kind === 'kick') && key && bleeds) {
          const g = this.s[e.side].gore;
          g[key] = Math.min(1, g[key] + GORE_PER_HIT);
        }
        this.squash[def] = { amp: Math.min(1, (e.strength ?? 0) / SQUASH_FULL), t: 0 };
      }
    }
    for (const side of [0, 1] as Side[]) {
      const f = m.fighters[side];
      const s = this.s[side];
      const a = f.action;
      const isKo = ko !== null && ko !== side;
      // Anstrengung
      const sub = m.phase === 'submission' && m.submission;
      const pummel = m.phase === 'clinch' && m.clinch && m.clinch.pummelAt[side] >= 0 && m.tick - m.clinch.pummelAt[side] < PUMMEL_TICKS;
      const striking = a.kind === 'strike' && a.frame < a.startup + a.move.active;
      const working = !isKo && (striking || a.kind === 'grapple' || pummel || (sub && sub.attacker === side));
      s.effort = working ? Math.min(1, s.effort + EFFORT_RISE) : Math.max(0, s.effort - EFFORT_FALL);
      // Schmerz
      if (hits[side] > 0) s.pain = Math.max(s.pain, hits[side]);
      if (sub && sub.attacker !== side) s.pain = Math.max(s.pain, sub.progress / 100);
      // Benommenheit und Müdigkeit
      const downed = isKo || (m.phase === 'knockdown' && m.knockdown?.downed === side);
      s.daze = downed ? 1 : s.daze + (f.daze / 100 - s.daze) * DAZE_FOLLOW;
      s.tired = f.winded > 0 ? 1 : Math.max(0, 1 - f.stamina / 50);
      s.ko = isKo;
      s.squash = squashAt(this.squash[side].amp, this.squash[side].t);
      // Anspannung
      const goal = { armN: 0, armF: 0, legN: 0, legF: 0 };
      if (!isKo) {
        if (a.kind === 'strike' && limbs[side]) {
          const active = a.startup + a.move.active;
          const k = a.frame < a.startup ? a.frame / Math.max(1, a.startup) : a.frame < active ? 1 : Math.max(0, 1 - (a.frame - active) / Math.max(1, a.total - active));
          goal[LIMB_OF[limbs[side]!]] = k;
        }
        if (a.kind === 'block' || a.kind === 'blockstun') {
          goal.armN = Math.max(goal.armN, 0.5);
          goal.armF = Math.max(goal.armF, 0.5);
        }
        if (pummel) goal.armN = Math.max(goal.armN, 0.7);
      }
      for (const k of Object.keys(goal) as Limb[]) s.tense[k] = isKo ? 0 : toward(s.tense[k], goal[k], TENSE_STEP);
      // Kleidung: Bewegung und Beinschwung aus der gezeigten Figur
      const now = shown.find((q) => q.side === side);
      const before = this.prev[side];
      if (now && before && now.mirror === before.mirror) {
        const v = (now.ax + now.pose.x * now.mirror - (before.ax + before.pose.x * before.mirror)) * f.facing;
        s.sway += (clamp(v / SWAY_FULL, -1, 1) - s.sway) * SWAY_FOLLOW;
        const kn = Math.min(1, angleDelta(before.pose.a.thighN, now.pose.a.thighN) / KICK_FULL);
        const kf = Math.min(1, angleDelta(before.pose.a.thighF, now.pose.a.thighF) / KICK_FULL);
        s.kick = [s.kick[0] + (kn - s.kick[0]) * 0.5, s.kick[1] + (kf - s.kick[1]) * 0.5];
      } else {
        s.sway *= 1 - SWAY_FOLLOW;
        s.kick = [s.kick[0] * 0.5, s.kick[1] * 0.5];
      }
      // Nachschwingen: Pendel an Kopf (Haar) und Becken (Gürtel), angestoßen von deren Beschleunigung
      if (now) {
        const j = solvePose(now.pose, now.ax, 0, now.mirror);
        const at = [j.head, j.pelvis];
        const last = this.pivots[side];
        const next = at.map((p, i) => {
          const v = last ? { x: p.x - last[i].p.x, y: p.y - last[i].p.y } : { x: 0, y: 0 };
          // ein Sprung (Spiegeln, Wechsel der Lage) ist keine Bewegung
          const jump = Math.hypot(v.x, v.y) > DANGLE_JUMP;
          const acc = last && !jump ? { x: v.x - last[i].v.x, y: v.y - last[i].v.y } : { x: 0, y: 0 };
          this.dangles[side][i].step(acc.x, acc.y);
          return { p, v: jump ? { x: 0, y: 0 } : v };
        });
        this.pivots[side] = next;
        s.swing = { hair: this.dangles[side][0].angle, belt: this.dangles[side][1].angle };
      }
      this.prev[side] = now ? { ...now } : null;
    }
    return this.s;
  }
}

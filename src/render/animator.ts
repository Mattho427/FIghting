import { KNOCKDOWN_TICKS } from '../sim/constants';
import { arenaLeft, arenaRight } from '../sim/venue';
import { droop } from '../sim/fatigue';
import { controlOf } from '../sim/grapple';
import type { Fighter, Match, Side } from '../sim/types';
import { FLOOR_Y } from './arena';
import type { FigurePart } from './figure';
import { PAIRS, POSES, STANCES, STRIKES } from './poses';
import { PoseSpring, SPRINGS, type SpringParams } from './motion/spring';
import { strikeLimb, strikePose } from './motion/strike';
import { FigureStates, type FigureState } from './motion/figureState';
import { Footwork, legIK } from './motion/feet';
import { breathe, breathRate } from './motion/body';
import { Ragdoll } from './motion/ragdoll';
import { NO_REACH, bendOf, limbOf, reachLimb, reachWeight, strikeTarget, type Limb } from './motion/reach';
import { hitClass, reactionImpulses, reactPose, type HitClass } from './motion/reaction';

export { strikePose };
import { SEGMENTS, lerpAngle, lerpPose, solvePose, withAngles, type Pose, type SegmentId } from './skeleton';
import { Transition } from './motion/transition';

export interface RenderFigure {
  side: Side;
  pose: Pose;
  ax: number;
  ay: number;
  mirror: 1 | -1;
  part: FigurePart;
  flash: number;
  /** Waagerechte Stauchung beim Umdrehen (1 = normal, −1..1). */
  turn: number;
  /** Was man dem Kämpfer ansieht (Gesicht, Muskeln, Haut, Kleidung). */
  state?: FigureState;
  /** Tiefe im Ring (+ hinten); fehlt sie, steht die Figur auf 0. */
  z?: number;
}

interface Target {
  pose: Pose;
  ax: number;
  mirror: 1 | -1;
  /** Wie die Gelenke dem Ziel folgen (Trägheit, Nachschwingen, Bindung). */
  spring: SpringParams;
  /** Füße fest am Boden (Bein-IK mit Schritten). */
  ik?: boolean;
  /** Blickrichtung sofort wechseln statt sich umzudrehen (Schlag, Block, Boden). */
  snapTurn?: boolean;
  /** Lage (Stand, Bodenposition, Submission): Wechsel lösen einen weichen Übergang aus. */
  key: string;
  /** Die Haltung kommt fertig aus der Physik (Ragdoll): ohne Feder übernehmen. */
  raw?: boolean;
}

interface Shown {
  spring: PoseSpring;
  ax: number;
  mirror: 1 | -1;
  /** 0 = steht; 1..TURN_TICKS = dreht sich gerade um. */
  turnT: number;
  feet: Footwork;
  /** 0..1: wie stark die festen Füße (Bein-IK) gerade wirken – wird ein- und ausgeblendet. */
  ikW: number;
  /** Die zuletzt gezeigten Beinwinkel (thighN, shinN, thighF, shinF), damit das Einblenden der IK kein Bein schleudert. */
  legs: number[] | null;
  key: string;
  trans: Transition;
}

/** Rückstoß: Feder (Steifigkeit, Dämpfung), Stoß je Treffer-Stärke, höchste Stoßgeschwindigkeit, Anteil beim Block, höchster Versatz (px). */
const KB_K = 0.06;
const KB_D = 0.45;
const KB_PER_STRENGTH = 0.4;
const KB_MAX_V = 9;
const KB_BLOCK = 0.45;
const KB_MAX = 16;

/** Schneller dreht sich kein Glied im Bild (Grad je Bild), außer bei Schlag, Treffer und Spiegeln. */
const MAX_TURN_TICK = 30;

/** Ab dieser Kontrolle (Betrag, 0..1) greifen die Hände im Clinch; so schnell blenden sie ein und aus (je Bild). */
const CLINCH_HANDS_FROM = 0.15;
const CLINCH_HANDS_RATE = 0.08;

/** So viele Bilder darf der letzte Treffer zurückliegen, damit er den Sturz bestimmt. */
const DOLL_HIT_WINDOW = 20;

/** Höchste Gelenkgeschwindigkeit (Grad je Tick) aus Treffer-Stößen, damit Serien den Kopf nicht verdrehen. */
const REACT_MAX_V = 18;

/** So schnell (je Tick) werden die festen Füße ein- und ausgeblendet. */
const IK_FADE = 0.25;

/** Schneller (Grad je Tick) macht das Einblenden der festen Füße ein Bein nie – so schnell wie die schnellste Reaktionsfeder. */
const IK_LEG_MAX_V = 24;

/** Vorzeichenbehafteter kürzester Winkelabstand von a nach b in Grad. */
const angleTo = (a: number, b: number) => lerpAngle(a, b, 1) - a;

/** So viele Ticks dauert das Umdrehen. */
const TURN_TICKS = 8;

/** Wie lange (Ticks) ein Arm beim Pummeln nach innen-oben schwimmt. */
const PUMMEL_SWIM = 10;

/** Clinch-Haltung nach dem Griffkampf: innen die Hände hoch am Nacken, außen tiefer; beim Pummeln schwimmt der vordere Arm hinein. */
export function clinchPose(m: Match, f: Fighter): Pose {
  const c = controlOf(m, f.side);
  const inside = withAngles(POSES.clinch, { uArmN: -62, fArmN: 5, uArmF: -55, fArmF: 15 });
  const outside = withAngles(POSES.clinch, { uArmN: 5, fArmN: 55, uArmF: 15, fArmF: 65 });
  let p = c >= 0 ? lerpPose(POSES.clinch, inside, c) : lerpPose(POSES.clinch, outside, -c);
  const at = m.clinch?.pummelAt[f.side] ?? -1;
  const since = m.tick - at;
  if (at >= 0 && since >= 0 && since < PUMMEL_SWIM) {
    const k = 1 - since / PUMMEL_SWIM;
    p = withAngles(p, { uArmN: p.a.uArmN - 45 * k, fArmN: p.a.fArmN - 50 * k });
  }
  return p;
}

/** Zeichnet eine Figur, beim Umdrehen waagerecht um das Becken gestaucht. */
export function drawTurned(ctx: CanvasRenderingContext2D, f: RenderFigure, draw: () => void): void {
  const sx = Math.abs(f.turn);
  if (sx >= 0.999) {
    draw();
    return;
  }
  const px = f.ax + f.pose.x * f.mirror;
  ctx.save();
  ctx.translate(px, 0);
  ctx.scale(Math.max(0.15, sx), 1);
  ctx.translate(-px, 0);
  draw();
  ctx.restore();
}

/** Fußpunkte einer Haltung relativ zum Becken (Posen-System, x nach vorn). */
function restFeet(p: Pose): { n: number; f: number } {
  const j = solvePose(p, 0, 0, 1);
  return { n: j.footN.x - j.pelvis.x, f: j.footF.x - j.pelvis.x };
}

const ease = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));

/** Vertauscht vordere und hintere Gliedmaßen (Links- statt Rechtsauslage). */
function swapSides(p: Pose): Pose {
  const a = p.a;
  return { ...p, a: { ...a, uArmN: a.uArmF, uArmF: a.uArmN, fArmN: a.fArmF, fArmF: a.fArmN, thighN: a.thighF, thighF: a.thighN, shinN: a.shinF, shinF: a.shinN } };
}

/** Stand-Haltung des Kämpfers, in Linksauslage gespiegelt. */
export function stanceFor(f: Fighter): Pose {
  const p = STANCES[f.style.stance] ?? STANCES.boxing;
  return f.stance === 'south' ? swapSides(p) : p;
}

/** Krümmung nach Körpertreffern: ab body 50 bis +12° nach vorn, hintere Hand tiefer am Körper. */
function hunch(p: Pose, body: number): Pose {
  const h = Math.max(0, Math.min(1, (body - 50) / 50));
  if (h <= 0) return p;
  return withAngles(p, { torso: p.a.torso + 12 * h, uArmF: p.a.uArmF + 14 * h, fArmF: p.a.fArmF + 10 * h });
}

/** Hinken ab leg 30: Das Becken sinkt bei jedem zweiten Schritt ein, bis 6 px bei leg 100. */
function limp(p: Pose, leg: number, tick: number): Pose {
  const k = Math.max(0, Math.min(1, (leg - 30) / 70));
  if (k <= 0) return p;
  const dip = Math.max(0, Math.sin(tick * 0.2)) ** 2 * 6 * k;
  return { ...p, y: p.y + dip, a: { ...p.a, torso: p.a.torso + dip * 0.6 } };
}

/** Zielpunkt des Herausdrehens (wie in der Simulation): auf die andere Seite, mindestens 60 px weg. */
function pivotGoal(m: Match, f: Fighter, opp: Fighter): number {
  const d = opp.x - f.x;
  const s = d === 0 ? f.facing : Math.sign(d);
  return Math.max(arenaLeft(m), Math.min(arenaRight(m), opp.x + s * Math.max(Math.abs(d), 60)));
}

export class Animator {
  private shown: (Shown | null)[] = [null, null];
  private flash = [0, 0];
  private states = new FigureStates();
  private lastSubKey = '';
  /** Atemphase je Kämpfer (versetzt, damit beide nicht im Gleichtakt atmen). */
  private breath = [0, 2.1];
  /** Letzte Trefferart je Kämpfer (für die Taumel-Haltung). */
  private react: HitClass[] = ['straight', 'straight'];
  /** Gliederpuppe je Kämpfer während Sturz und K.o. (sonst null). */
  private dolls: (Ragdoll | null)[] = [null, null];
  /** Letzter Treffer je Kämpfer (Art, Wucht, Bild-Tick), damit der Sturz zum Schlag passt. */
  private lastHit: ({ cls: HitClass; strength: number; at: number } | null)[] = [null, null];
  private frame = 0;
  /** Rückstoß je Kämpfer: Versatz des gezeigten Ankers (px) und seine Geschwindigkeit. */
  private kb = [{ x: 0, v: 0 }, { x: 0, v: 0 }];

  /** Wie weit der gezeigte Körper gerade zurückgeschoben ist (px, Weltkoordinaten). */
  knockback(side: number): number {
    return this.kb[side].x;
  }

  /** Stoß vom Angreifer weg (`dir` ±1): stärker = weiter, geblockt weniger. */
  private knock(side: number, dir: number, strength: number, blocked: boolean): void {
    if (!dir) return;
    this.kb[side].v += dir * Math.min(KB_MAX_V, strength * KB_PER_STRENGTH) * (blocked ? KB_BLOCK : 1);
  }

  /** Zuletzt gezeigte Haltung je Kämpfer (für die Drehgrenze). */
  private lastOut: ({ pose: Pose; mirror: 1 | -1 } | null)[] = [null, null];
  /** Gewicht der Clinch-Hände je Kämpfer, [innen, außen] (gleitet). */
  private clinchW: [number, number][] = [[0, 0], [0, 0]];

  /** Gewicht `w[i]` höchstens CLINCH_HANDS_RATE je Bild Richtung `goal` bewegen; gibt den neuen Wert zurück. */
  private glide(w: [number, number], i: 0 | 1, goal: number): number {
    w[i] += Math.max(-CLINCH_HANDS_RATE, Math.min(CLINCH_HANDS_RATE, goal - w[i]));
    return w[i];
  }
  /** Gezeigte Tiefe je Kämpfer: gleitet höchstens 4 px je Schritt (kein Sprung beim Clinch). */
  private shownZ = [0, 0];
  private pending: [Partial<Record<SegmentId | 'x' | 'y', number>> | null, Partial<Record<SegmentId | 'x' | 'y', number>> | null] = [null, null];
  /** Bildschirmwackeln in Pixeln, klingt ab. */
  shake = 0;
  /** 0..1 Stimmung der Zuschauer. */
  hype = 0;

  update(m: Match): RenderFigure[] {
    this.frame++;
    for (const e of m.events) {
      if ((e.type === 'hit' || e.type === 'counter' || e.type === 'groundHit') && e.side !== undefined) {
        const def = 1 - e.side;
        this.flash[def] = 1;
        const strength = e.strength ?? 0;
        const by = m.fighters[e.side]?.action;
        if (e.type !== 'groundHit' && by?.kind === 'strike') {
          const cls = hitClass(by.move);
          this.react[def] = cls;
          this.lastHit[def] = { cls, strength, at: this.frame };
          // Stöße sammeln; angewendet, bevor die Feder in diesem Tick zieht
          const imp = reactionImpulses(cls, strength);
          const acc = this.pending[def] ?? {};
          for (const [k, v] of Object.entries(imp) as [SegmentId | 'x' | 'y', number][]) acc[k] = (acc[k] ?? 0) + v;
          this.pending[def] = acc;
        }
        // Rückstoß: weg vom Angreifer, nur im Stand
        if (e.type !== 'groundHit' && m.phase === 'distance') this.knock(def, Math.sign(m.fighters[def].x - m.fighters[e.side].x), strength, false);
        if (strength > 3) this.shake = Math.max(this.shake, Math.min(12, strength * 1.6));
        this.hype = Math.min(1, this.hype + strength * 0.03);
      }
      if (e.type === 'block' && e.side !== undefined && m.phase === 'distance') {
        const def = 1 - e.side;
        this.knock(def, Math.sign(m.fighters[def].x - m.fighters[e.side].x), e.strength ?? 0, true);
      }
      if (e.type === 'knockdown' || e.type === 'takedown' || e.type === 'throw' || e.type === 'tap' || e.type === 'ko' || e.type === 'tko') {
        this.shake = Math.max(this.shake, 14);
        this.hype = 1;
      }
    }
    this.flash = this.flash.map((f) => Math.max(0, f - 0.16));
    this.shake *= 0.82;
    this.hype = Math.max(0, this.hype - 0.004);

    for (const k of this.kb) {
      k.v += -KB_K * k.x - KB_D * k.v;
      k.x = Math.max(-KB_MAX, Math.min(KB_MAX, k.x + k.v));
    }
    for (const side of [0, 1] as Side[]) this.breath[side] += breathRate(m.fighters[side].stamina, m.fighters[side].winded > 0);
    const targets = this.targets(m);
    const out: RenderFigure[] = [];
    const shownPose: Pose[] = [];
    const turn = [1, 1];
    const mirror: (1 | -1)[] = [1, 1];
    for (const side of [0, 1] as Side[]) {
      const tg = targets[side];
      let cur = this.shown[side];
      if (!cur) {
        cur = { spring: new PoseSpring(tg.pose), ax: tg.ax, mirror: tg.mirror, turnT: 0, feet: new Footwork(), ikW: tg.ik ? 1 : 0, legs: null, key: tg.key, trans: new Transition() };
        this.shown[side] = cur;
      } else {
        // Umdrehen: über TURN_TICKS, außer mitten im Schlag/Block oder am Boden
        if (cur.mirror !== tg.mirror && (tg.snapTurn || cur.turnT === 0)) {
          if (tg.snapTurn) {
            cur.mirror = tg.mirror;
            cur.turnT = 0;
            // die alten Fußpunkte liegen jetzt spiegelverkehrt: keine Bein-IK mehr dorthin
            cur.ikW = 0;
          } else cur.turnT = 1;
        } else if (cur.turnT > 0) cur.turnT++;
        const imp = this.pending[side];
        if (imp) for (const [k, v] of Object.entries(imp) as [SegmentId | 'x' | 'y', number][]) cur.spring.impulse(k, v, REACT_MAX_V);
        this.pending[side] = null;
        // Lagewechsel (Stand ↔ Boden, Bodenposition, Submission): weicher Übergang, Würfe auf einem Bogen
        if (tg.key !== cur.key) {
          const thrown = m.events.some((e) => e.type === 'throw' || e.type === 'takedown');
          const upright = !tg.key.startsWith('g:') && !cur.key.startsWith('g:');
          cur.trans.start(cur.spring.pose, tg.pose, thrown ? 20 : 16, thrown ? 14 : 0, !upright);
          cur.key = tg.key;
        }
        const goal = cur.trans.at(tg.pose);
        cur.trans.step();
        if (tg.raw) cur.spring.snap(tg.pose);
        else cur.spring.step(goal ?? tg.pose, goal ? SPRINGS.guard : tg.spring);
        // Der Anker ist die Position aus dem Spiel: nie verzögert (Treffer und Abstand stimmen so immer);
        // dazu nur der kurze Rückstoß eines Treffers (im Stand)
        cur.ax = tg.ax + (tg.key.startsWith('g:') ? 0 : this.kb[side].x);
      }
      let shownMirror = cur.mirror;
      let tv = 1;
      const fa = m.fighters[side].action;
      if (fa.kind === 'pivot' && m.phase === 'distance') {
        // Herausdrehen: um den Gegner herum gleiten und dabei einmal ganz umdrehen
        const f = m.fighters[side];
        const k = ease(fa.frame / fa.total);
        cur.ax = f.x + (pivotGoal(m, f, m.fighters[1 - side]) - f.x) * k;
        tv = Math.cos(k * Math.PI);
        shownMirror = (tv < 0 ? -f.facing : f.facing) as 1 | -1;
        // danach blickt er andersherum: kein zweites Umdrehen, wenn die Simulation die Richtung wechselt
        cur.mirror = shownMirror;
        cur.turnT = 0;
      } else if (fa.kind === 'strike' && fa.move.spin && fa.frame < fa.startup && m.phase === 'distance') {
        // Drehtritt: beim Ausholen einmal ganz herum, beim Treffer wieder zum Gegner
        tv = Math.cos((fa.frame / fa.startup) * 2 * Math.PI);
        if (tv < 0) shownMirror = (-cur.mirror) as 1 | -1;
      } else if (cur.turnT > 0) {
        tv = Math.cos((cur.turnT / TURN_TICKS) * Math.PI);
        if (tv < 0) shownMirror = (-cur.mirror) as 1 | -1;
        if (cur.turnT >= TURN_TICKS) {
          cur.mirror = (-cur.mirror) as 1 | -1;
          cur.turnT = 0;
        }
      }
      // Füße: fest am Boden, Beine per IK
      let pose = cur.spring.pose;
      const pelvisX = cur.ax + pose.x * shownMirror;
      // während eines Lagewechsels (z. B. Aufstehen) noch keine festen Füße
      const ikOn = !!tg.ik && !cur.trans.active;
      const wPrev = cur.ikW;
      let w = Math.max(0, Math.min(1, wPrev + (ikOn ? IK_FADE : -IK_FADE)));
      const feet = cur.feet.update(pelvisX, shownMirror, restFeet(tg.pose), w > 0);
      if (w > 0) {
        const lift = Math.min(feet.n.y, feet.f.y);
        const hipAt = (ww: number) => ({ x: pelvisX, y: FLOOR_Y + pose.y + lift * 0.25 * ww });
        let n = legIK(hipAt(w), { x: feet.n.x, y: FLOOR_Y + feet.n.y }, shownMirror);
        let f = legIK(hipAt(w), { x: feet.f.x, y: FLOOR_Y + feet.f.y }, shownMirror);
        const a = pose.a;
        if (w > wPrev && cur.legs) {
          // weit entfernte Beine (abgebrochener Kick) gleiten in die festen Füße statt zu springen:
          // gezeigt = Feder + w·(IK − Feder); w nur so weit erhöhen, dass kein Bein schneller wird als IK_LEG_MAX_V
          const spring = [a.thighN, a.shinN, a.thighF, a.shinF];
          const ikA = [n.thigh, n.shin, f.thigh, f.shin];
          let hi = w;
          let lo = wPrev;
          for (let i = 0; i < 4; i++) {
            const d = angleTo(spring[i], ikA[i]);
            const off = angleTo(cur.legs[i], spring[i]);
            if (Math.abs(d) < 1e-6) continue;
            const w1 = (-IK_LEG_MAX_V - off) / d;
            const w2 = (IK_LEG_MAX_V - off) / d;
            hi = Math.min(hi, Math.max(w1, w2));
            lo = Math.max(lo, Math.min(w1, w2));
          }
          const lim = hi >= lo ? hi : wPrev;
          if (lim < w) {
            w = Math.max(wPrev, lim);
            n = legIK(hipAt(w), { x: feet.n.x, y: FLOOR_Y + feet.n.y }, shownMirror);
            f = legIK(hipAt(w), { x: feet.f.x, y: FLOOR_Y + feet.f.y }, shownMirror);
          }
        }
        const y = pose.y + lift * 0.25 * w;
        pose = {
          x: pose.x,
          y,
          a: { ...a, thighN: lerpAngle(a.thighN, n.thigh, w), shinN: lerpAngle(a.shinN, n.shin, w), thighF: lerpAngle(a.thighF, f.thigh, w), shinF: lerpAngle(a.shinF, f.shin, w) },
        };
      }
      cur.ikW = w;
      cur.legs = [pose.a.thighN, pose.a.shinN, pose.a.thighF, pose.a.shinF];
      shownPose[side] = pose;
      turn[side] = tv;
      mirror[side] = shownMirror;
    }
    // Bild-Zustand: Gesicht, Muskeln, Haut, Kleidung
    const limbs = m.fighters.map((f) => {
      const a = f.action;
      if (a.kind !== 'strike') return null;
      const base = m.phase === 'clinch' ? POSES.clinch : stanceFor(f);
      const anim = STRIKES[a.move.anim];
      return anim ? strikeLimb(base, anim.hit(base)) : null;
    }) as [SegmentId | null, SegmentId | null];
    this.reach(m, shownPose, mirror, turn);
    this.calm(m, shownPose, mirror);
    const states = this.states.update(m, ([0, 1] as Side[]).map((side) => ({ side, pose: shownPose[side], ax: this.shown[side]!.ax, mirror: mirror[side] })), limbs);
    // Zeichenreihenfolge
    for (const side of [0, 1] as Side[]) {
      const d = m.fighters[side].z - this.shownZ[side];
      this.shownZ[side] += Math.max(-4, Math.min(4, d));
    }
    const order = this.drawOrder(m);
    for (const { side, part } of order) {
      const s = this.shown[side]!;
      out.push({ side, pose: shownPose[side], ax: s.ax, ay: FLOOR_Y, mirror: mirror[side], part, flash: this.flash[side], turn: turn[side], state: states[side], z: this.shownZ[side] });
    }
    return out;
  }

  private drawOrder(m: Match): { side: Side; part: FigurePart }[] {
    if ((m.phase === 'ground' || m.phase === 'submission' || (m.phase === 'over' && m.ground)) && m.ground) {
      const g = m.ground;
      const key = m.phase === 'submission' && m.submission ? m.submission.id : g.position;
      const pair = PAIRS[key] ?? PAIRS[g.position];
      const top = g.top;
      const bottom = (1 - top) as Side;
      const first = pair.topFirst ? top : bottom;
      const second = (1 - first) as Side;
      if (pair.split) return [{ side: first, part: 'back' }, { side: second, part: 'all' }, { side: first, part: 'front' }];
      return [{ side: first, part: 'all' }, { side: second, part: 'all' }];
    }
    // Wer gerade angreift, wird vorn gezeichnet
    const [a, b] = m.fighters;
    const aAct = a.action.kind === 'strike' || a.action.kind === 'grapple';
    const bAct = b.action.kind === 'strike' || b.action.kind === 'grapple';
    if (bAct && !aAct) return [{ side: 0, part: 'all' }, { side: 1, part: 'all' }];
    if (aAct && !bAct) return [{ side: 1, part: 'all' }, { side: 0, part: 'all' }];
    return [{ side: 1, part: 'all' }, { side: 0, part: 'all' }];
  }

  private targets(m: Match): [Target, Target] {
    if ((m.phase === 'ground' || m.phase === 'submission') && m.ground) return this.groundTargets(m);
    if (m.phase === 'over' && m.ground) return this.groundTargets(m);
    return [this.standing(m, m.fighters[0]), this.standing(m, m.fighters[1])];
  }

  private groundTargets(m: Match): [Target, Target] {
    const g = m.ground!;
    const sub = m.phase === 'submission' || (m.phase === 'over' && m.result?.method === 'Submission') ? m.submission : null;
    const key = sub ? sub.id : g.position;
    const subKey = sub ? `${sub.id}:${sub.attacker}` : '';
    const pair = PAIRS[key] ?? PAIRS[g.position];
    const mirror = g.dir;
    const top = g.top;
    let topPose = pair.top;
    let bottomPose = pair.bottom;
    const t = m.tick;

    // Gewicht: Druck senkt die Hüfte des Oberen und neigt ihn vor; Raum stemmt die Arme des Unteren hoch und schiebt seine Hüfte weg
    if (!sub) {
      const w = Math.max(-1, Math.min(1, g.weight / 100));
      if (w > 0) topPose = { ...topPose, y: topPose.y + 8 * w, a: { ...topPose.a, torso: topPose.a.torso + 12 * w } };
      if (w < 0) {
        const r = -w;
        const away = pair.top.x >= pair.bottom.x ? -1 : 1;
        const framed = lerpPose(bottomPose, withAngles(bottomPose, { uArmN: -90, fArmN: -90, uArmF: -85, fArmF: -88 }), r);
        bottomPose = { ...framed, x: bottomPose.x + away * 10 * r };
      }
    }

    // Bodenschlag: Arm holt aus und schlägt nach unten
    if (g.strike) {
      const st = g.strike;
      const k = st.frame / st.startup;
      const arm = (p: Pose, isTop: boolean): Pose => {
        if (isTop) {
          const raised = withAngles(p, { uArmN: -70, fArmN: -120 });
          const down = withAngles(p, { uArmN: 70, fArmN: 70 });
          return k < 1 ? lerpPose(p, raised, ease(k)) : lerpPose(down, p, ease((st.frame - st.startup) / 12));
        }
        const up = withAngles(p, { uArmN: -90, fArmN: -90 });
        return k < 1 ? lerpPose(p, up, ease(k) * 0.4) : lerpPose(up, p, ease((st.frame - st.startup) / 10));
      };
      if (st.by === top) topPose = arm(topPose, true);
      else bottomPose = arm(bottomPose, false);
    }
    // Laufende Duell-Aktion: Angreifer verlagert sich sichtbar zur gewählten Seite
    if (g.pending) {
      const p = g.pending;
      const k = ease(p.frame / p.window);
      const screenDir = p.dirKey === 'right' ? 1 : -1;
      const shift = screenDir * mirror * 12 * k;
      if (p.by === top) topPose = { ...topPose, x: topPose.x + shift, y: topPose.y - 3 * k };
      else bottomPose = { ...bottomPose, x: bottomPose.x + shift * 0.7, a: { ...bottomPose.a, torso: bottomPose.a.torso - 8 * k * mirror * screenDir } };
      if (p.defense === 'ok') {
        const dShift = screenDir * mirror * 6;
        if (p.by === top) bottomPose = { ...bottomPose, x: bottomPose.x + dShift };
        else topPose = { ...topPose, x: topPose.x + dShift };
      }
    }
    // Submission: Zittern je nach Fortschritt
    if (sub && m.phase === 'submission') {
      const j = 1 + (sub.progress / 100) * 2.5;
      const jitter = Math.sin(t * 1.7) * j;
      topPose = { ...topPose, x: topPose.x + jitter * 0.5, y: topPose.y + Math.cos(t * 2.1) * j * 0.4 };
      bottomPose = { ...bottomPose, x: bottomPose.x - jitter * 0.4 };
    }
    const fresh = subKey !== this.lastSubKey;
    this.lastSubKey = subKey;
    const spring = fresh ? SPRINGS.guard : SPRINGS.ground;
    const tops: Target = { pose: topPose, ax: g.anchorX, mirror, spring, snapTurn: true, key: `g:${key}:t` };
    const bottoms: Target = { pose: bottomPose, ax: g.anchorX, mirror, spring, snapTurn: true, key: `g:${key}:b` };
    return top === 0 ? [tops, bottoms] : [bottoms, tops];
  }

  /**
   * Kein Glied dreht sich im Bild schneller als MAX_TURN_TICK je Bild – außer im eigenen Schlag, im Tick eines
   * eingesteckten Treffers oder beim Spiegeln. Gibt außerdem eigene Kopien heraus (nie das Objekt der Feder).
   */
  private calm(m: Match, poses: Pose[], mirror: (1 | -1)[]): void {
    for (const side of [0, 1] as Side[]) {
      const prev = this.lastOut[side];
      const f = m.fighters[side];
      const struck = m.events.some((e) => (e.type === 'hit' || e.type === 'counter' || e.type === 'ko' || e.type === 'tko' || e.type === 'knockdown') && e.side === 1 - side);
      const a = { ...poses[side].a };
      if (prev && prev.mirror === mirror[side] && f.action.kind !== 'strike' && !struck) {
        for (const k of SEGMENTS) {
          const d = lerpAngle(prev.pose.a[k], a[k], 1) - prev.pose.a[k];
          if (Math.abs(d) > MAX_TURN_TICK) a[k] = prev.pose.a[k] + Math.sign(d) * MAX_TURN_TICK;
        }
      }
      poses[side] = { x: poses[side].x, y: poses[side].y, a };
      this.lastOut[side] = { pose: poses[side], mirror: mirror[side] };
    }
  }

  /**
   * Treffer-IK und Clinch-Hände auf die gezeigten Haltungen, sobald beide Kämpfer stehen:
   * Faust/Fuß landet im Treffer am Ziel, im Clinch liegen die Hände am Nacken (innen) bzw. an Schulter und Arm (außen).
   */
  private reach(m: Match, poses: Pose[], mirror: (1 | -1)[], turn: number[]): void {
    if (m.phase !== 'distance' && m.phase !== 'clinch') {
      this.clinchW = [[0, 0], [0, 0]];
      return;
    }
    const joints = ([0, 1] as Side[]).map((s) => solvePose(poses[s], this.shown[s]!.ax, FLOOR_Y, mirror[s]));
    const next = [...poses];
    for (const side of [0, 1] as Side[]) {
      const o = 1 - side;
      const f = m.fighters[side];
      const a = f.action;
      const ax = this.shown[side]!.ax;
      const steady = Math.abs(turn[side]) >= 0.999;
      let striking: Limb | null = null;
      if (steady && a.kind === 'strike' && !NO_REACH.has(a.move.anim)) {
        const base = m.phase === 'clinch' ? POSES.clinch : stanceFor(f);
        const anim = STRIKES[a.move.anim];
        const hit = anim?.hit(base);
        striking = hit ? limbOf(strikeLimb(base, hit)) : null;
        if (hit && striking) {
          const w = reachWeight(a.frame, a.startup, a.move.active, a.total);
          const from = striking.startsWith('arm') ? joints[side].shoulder : joints[side].pelvis;
          next[side] = reachLimb(next[side], ax, FLOOR_Y, mirror[side], striking, strikeTarget(joints[o], from, a.move.height), w, bendOf(hit, striking));
        }
      }
      // Gewicht innen/außen je für sich: wechselt die Kontrolle, gleiten die Hände um statt zu springen
      let cw = 0;
      if (m.phase === 'clinch' && steady) {
        const at = m.clinch?.pummelAt[side] ?? -1;
        const swim = at >= 0 && m.tick - at >= 0 && m.tick - at < PUMMEL_SWIM;
        cw = swim ? 0 : Math.max(0, Math.min(1, (Math.abs(controlOf(m, side)) - CLINCH_HANDS_FROM) / 0.4));
      }
      const inside = controlOf(m, side) >= 0;
      const wIn = this.glide(this.clinchW[side], 0, inside ? cw : 0);
      const wOut = this.glide(this.clinchW[side], 1, inside ? 0 : cw);
      if (m.phase !== 'clinch' || (wIn <= 0 && wOut <= 0)) continue;
      const oj = joints[o];
      const away = Math.sign(oj.neck.x - joints[side].neck.x) || 1;
      for (const limb of ['armN', 'armF'] as const) {
        if (limb === striking) continue;
        const bend = bendOf(POSES.clinch, limb);
        // innen: Hände hinter dem Hinterkopf verschränkt; außen: an Schulter und Oberarm
        const behind = { x: oj.neck.x + (oj.head.x - oj.neck.x) * 0.55 + away * 5, y: oj.neck.y + (oj.head.y - oj.neck.y) * 0.55 + (limb === 'armN' ? -2 : 2) };
        const frame = { x: oj.shoulder.x, y: oj.shoulder.y + (limb === 'armN' ? 2 : 10) };
        if (wIn > 0) next[side] = reachLimb(next[side], ax, FLOOR_Y, mirror[side], limb, behind, wIn, bend);
        if (wOut > 0) next[side] = reachLimb(next[side], ax, FLOOR_Y, mirror[side], limb, frame, wOut, bend);
      }
    }
    poses[0] = next[0];
    poses[1] = next[1];
  }

  /** Die Gliederpuppe dieses Kämpfers: beim ersten Aufruf aus der gezeigten Haltung und dem letzten Treffer, dann je Bild ein Schritt. */
  private doll(side: Side): Ragdoll {
    let d = this.dolls[side];
    if (!d) {
      const h = this.lastHit[side];
      // ohne frischen Treffer (z. B. Erschöpfung) sackt er nur weich zusammen
      const hit = h && this.frame - h.at <= DOLL_HIT_WINDOW ? { cls: h.cls, strength: h.strength } : { cls: 'straight' as const, strength: 2 };
      d = new Ragdoll(this.shown[side]?.spring.pose ?? POSES.down, hit);
      this.dolls[side] = d;
    }
    d.step();
    return d;
  }

  private standing(m: Match, f: Fighter): Target {
    const stance = hunch(stanceFor(f), f.body);
    const mirror = f.facing;
    const a = f.action;
    const breath = this.breath[f.side];
    const inClinch = m.phase === 'clinch';
    const base = inClinch ? clinchPose(m, f) : stance;
    // Stand-Haltungen folgen der Auslage
    const own = (p: Pose): Pose => (f.stance === 'south' && !inClinch ? swapSides(p) : p);
    const legsFree = a.kind === 'strike' && /^(thigh|shin)/.test(strikeLimb(base, STRIKES[a.move.anim]?.hit(base) ?? base));
    // Ein Low-Kick nimmt das Bein weg: dann stehen die Füße nicht fest
    const legHit = a.kind === 'hitstun' && this.react[f.side] === 'low';
    const ik = !legsFree && !legHit && ['idle', 'walk', 'block', 'blockstun', 'duck', 'hitstun', 'strike'].includes(a.kind) && m.phase !== 'over' && m.phase !== 'knockdown';
    const snapTurn = a.kind === 'strike' || a.kind === 'block' || a.kind === 'blockstun' || inClinch;
    const mk = (pose: Pose, spring: SpringParams = SPRINGS.guard): Target => ({ pose, ax: f.x, mirror, spring, ik, snapTurn, key: inClinch ? 'clinch' : 'stand' });

    // Sturz (Niederschlag, K.o. im Stand): die Gliederpuppe übernimmt
    const fall = (): Target => ({ ...mk(this.doll(f.side).pose(), SPRINGS.strike), raw: true });
    if (m.phase === 'over' && m.result) {
      const r = m.result;
      if (r.winner === f.side) return mk(POSES.victory, SPRINGS.idle);
      if (r.winner !== null && (r.method === 'KO' || r.method === 'TKO')) return fall();
      return mk(stance, SPRINGS.idle);
    }
    if (m.phase === 'knockdown' && m.knockdown) {
      const k = m.knockdown;
      if (k.downed === f.side) {
        const left = KNOCKDOWN_TICKS - k.ticks;
        if (left < 30) return mk(lerpPose(POSES.sitUp, stance, ease(1 - left / 30)), SPRINGS.guard);
        if (left < 70) return mk(POSES.sitUp, SPRINGS.idle);
        return fall();
      }
    }
    this.dolls[f.side] = null;
    switch (a.kind) {
      case 'strike':
        return mk(strikePose(base, a.move, a.frame, a.startup, a.total), SPRINGS.strike);
      case 'block':
      case 'blockstun':
        return mk(breathe(inClinch ? withAngles(POSES.clinch, { uArmN: 60, fArmN: -95, uArmF: 70, fArmF: -100 }) : own(POSES.block), breath, f.stamina, false), { ...SPRINGS.guard, bind: Math.max(10, 30 - 10 * f.actionTicks), maxStep: 30 });
      case 'duck':
        return mk(own(POSES.duck), SPRINGS.guard);
      case 'hitstun': {
        const hp = reactPose(base, this.react[f.side], a.heavy);
        return mk(f.actionTicks < 5 ? hp : lerpPose(hp, base, ease((f.actionTicks - 5) / 14)), SPRINGS.react);
      }
      case 'stumble':
        return mk(own(POSES.stumble), SPRINGS.react);
      case 'grapple': {
        const k = ease(a.frame / a.startup);
        if (a.grapple === 'shoot') return mk(lerpPose(stance, POSES.shoot, k));
        if (a.grapple === 'clinchEntry') return mk(lerpPose(stance, POSES.clinchReach, k));
        if (a.grapple === 'pullGuard') return mk(lerpPose(POSES.clinch, POSES.sitUp, k));
        const anim = a.td?.anim ?? 'bodyLock';
        return mk(lerpPose(POSES.clinch, POSES[anim] ?? POSES.bodyLock, k));
      }
      case 'walk': {
        // Beine kommen aus der Beinarbeit; der Oberkörper lehnt leicht in die Gehrichtung
        const back = a.dir !== f.facing;
        return mk(limp(breathe(withAngles(base, { torso: base.a.torso + (back ? -3 : 3) }), breath, f.stamina, true, droop(f)), f.leg, m.tick));
      }
      case 'feint': {
        // angetäuschter Jab: höchstens 40 % ausgestreckt, dann zurück
        const jab = f.style.moves.j;
        if (!jab) return mk(base);
        const hit = strikePose(base, jab, jab.startup, jab.startup, jab.startup + jab.active + jab.recovery);
        return mk(lerpPose(base, hit, 0.4 * Math.sin(Math.PI * Math.min(1, a.frame / a.total))), SPRINGS.strike);
      }
      case 'switch': {
        // Wechselschritt: zur anderen Auslage hinüber, mit kleinem Hüpfer
        const k = ease(a.frame / a.total);
        const other = hunch(stanceFor({ ...f, stance: f.stance === 'ortho' ? 'south' : 'ortho' }), f.body);
        const p = lerpPose(base, other, k);
        return mk({ ...p, y: p.y - 4 * Math.sin(Math.PI * k) }, SPRINGS.guard);
      }
      case 'pivot':
        return mk(base, SPRINGS.guard);
      case 'sidestep': {
        // Seitschritt: kurz in die Knie, Oberkörper bleibt beim Gegner
        const k = Math.sin(Math.PI * Math.min(1, a.frame / a.total));
        return mk({ ...base, y: base.y + 6 * k }, SPRINGS.guard);
      }
      case 'down':
        return mk(POSES.down, SPRINGS.ground);
      default:
        return mk(breathe(base, breath, f.stamina, true, droop(f)), SPRINGS.idle);
    }
  }
}

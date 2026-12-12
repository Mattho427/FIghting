import { KNOCKDOWN_TICKS } from '../sim/constants';
import type { Fighter, Match, MoveDef, Side } from '../sim/types';
import { FLOOR_Y } from './arena';
import type { FigurePart } from './figure';
import { PAIRS, POSES, STANCES, STRIKES } from './poses';
import { PoseSpring, SPRINGS, type SpringParams } from './motion/spring';
import { lerpPose, withAngles, type Pose } from './skeleton';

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
}

interface Target {
  pose: Pose;
  ax: number;
  mirror: 1 | -1;
  /** Wie die Gelenke dem Ziel folgen (Trägheit, Nachschwingen, Bindung). */
  spring: SpringParams;
}

interface Shown {
  spring: PoseSpring;
  ax: number;
  mirror: 1 | -1;
}

const ease = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));

function stanceOf(f: Fighter): Pose {
  return STANCES[f.style.stance] ?? STANCES.boxing;
}

/** Pose eines Schlags zum Zeitpunkt `frame`. */
export function strikePose(base: Pose, move: MoveDef, frame: number, startup: number, total: number): Pose {
  const shape = STRIKES[move.anim] ?? STRIKES.jab;
  const hit = shape.hit(base);
  const activeEnd = startup + move.active;
  if (frame < startup) {
    const t = frame / startup;
    if (shape.chamber) {
      const ch = shape.chamber(base);
      return t < 0.55 ? lerpPose(base, ch, ease(t / 0.55)) : lerpPose(ch, hit, ease((t - 0.55) / 0.45));
    }
    return lerpPose(base, hit, ease(t));
  }
  if (frame < activeEnd) return hit;
  return lerpPose(hit, base, ease((frame - activeEnd) / Math.max(1, total - activeEnd)));
}

function bob(p: Pose, t: number, amp = 1.5): Pose {
  return { ...p, y: p.y + Math.sin(t * 0.09) * amp };
}

function walkPose(base: Pose, ticks: number, back: boolean): Pose {
  const ph = ticks * (back ? -0.28 : 0.28);
  const s = Math.sin(ph);
  const c = Math.cos(ph);
  return withAngles(base, {
    thighN: base.a.thighN + s * 13,
    shinN: base.a.shinN + Math.max(0, c) * 14,
    thighF: base.a.thighF - s * 13,
    shinF: base.a.shinF + Math.max(0, -c) * 14,
  }, 0, -Math.abs(s) * 2);
}

export class Animator {
  private shown: (Shown | null)[] = [null, null];
  private flash = [0, 0];
  private lastSubKey = '';
  /** Bildschirmwackeln in Pixeln, klingt ab. */
  shake = 0;
  /** 0..1 Stimmung der Zuschauer. */
  hype = 0;

  update(m: Match): RenderFigure[] {
    for (const e of m.events) {
      if ((e.type === 'hit' || e.type === 'counter' || e.type === 'groundHit') && e.side !== undefined) {
        const def = 1 - e.side;
        this.flash[def] = 1;
        const strength = e.strength ?? 0;
        if (strength > 3) this.shake = Math.max(this.shake, Math.min(12, strength * 1.6));
        this.hype = Math.min(1, this.hype + strength * 0.03);
      }
      if (e.type === 'knockdown' || e.type === 'takedown' || e.type === 'throw' || e.type === 'tap' || e.type === 'ko' || e.type === 'tko') {
        this.shake = Math.max(this.shake, 14);
        this.hype = 1;
      }
    }
    this.flash = this.flash.map((f) => Math.max(0, f - 0.16));
    this.shake *= 0.82;
    this.hype = Math.max(0, this.hype - 0.004);

    const targets = this.targets(m);
    const out: RenderFigure[] = [];
    for (const side of [0, 1] as Side[]) {
      const tg = targets[side];
      const cur = this.shown[side];
      if (!cur || cur.mirror !== tg.mirror) {
        this.shown[side] = { spring: new PoseSpring(tg.pose), ax: tg.ax, mirror: tg.mirror };
      } else {
        cur.spring.step(tg.pose, tg.spring);
        // Der Anker ist die Position aus dem Spiel: nie verzögert (Treffer und Abstand stimmen so immer).
        cur.ax = tg.ax;
      }
    }
    // Zeichenreihenfolge
    const order = this.drawOrder(m);
    for (const { side, part } of order) {
      const s = this.shown[side]!;
      out.push({ side, pose: s.spring.pose, ax: s.ax, ay: FLOOR_Y, mirror: s.mirror, part, flash: this.flash[side], turn: 1 });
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
    const tops: Target = { pose: topPose, ax: g.anchorX, mirror, spring };
    const bottoms: Target = { pose: bottomPose, ax: g.anchorX, mirror, spring };
    return top === 0 ? [tops, bottoms] : [bottoms, tops];
  }

  private standing(m: Match, f: Fighter): Target {
    const stance = stanceOf(f);
    const mirror = f.facing;
    const a = f.action;
    const t = m.tick;
    const inClinch = m.phase === 'clinch';
    const base = inClinch ? POSES.clinch : stance;
    const mk = (pose: Pose, spring: SpringParams = SPRINGS.guard): Target => ({ pose, ax: f.x, mirror, spring });

    if (m.phase === 'over' && m.result) {
      const r = m.result;
      if (r.winner === f.side) return mk(POSES.victory, SPRINGS.idle);
      if (r.winner !== null && (r.method === 'KO' || r.method === 'TKO')) return mk(POSES.down, SPRINGS.ground);
      return mk(stance, SPRINGS.idle);
    }
    if (m.phase === 'knockdown' && m.knockdown) {
      const k = m.knockdown;
      if (k.downed === f.side) {
        const left = KNOCKDOWN_TICKS - k.ticks;
        if (left < 30) return mk(lerpPose(POSES.sitUp, stance, ease(1 - left / 30)), SPRINGS.guard);
        if (left < 70) return mk(POSES.sitUp, SPRINGS.idle);
        return mk(POSES.down, SPRINGS.ground);
      }
    }
    switch (a.kind) {
      case 'strike':
        return mk(strikePose(base, a.move, a.frame, a.startup, a.total), SPRINGS.strike);
      case 'block':
      case 'blockstun':
        return mk(inClinch ? withAngles(POSES.clinch, { uArmN: 60, fArmN: -95, uArmF: 70, fArmF: -100 }) : POSES.block, { ...SPRINGS.guard, bind: Math.max(10, 30 - 10 * f.actionTicks) });
      case 'duck':
        return mk(POSES.duck, SPRINGS.guard);
      case 'hitstun': {
        const hp = a.heavy ? POSES.hitHeavy : POSES.hit;
        return mk(f.actionTicks < 5 ? hp : lerpPose(hp, base, ease((f.actionTicks - 5) / 14)), SPRINGS.react);
      }
      case 'stumble':
        return mk(POSES.stumble, SPRINGS.react);
      case 'grapple': {
        const k = ease(a.frame / a.startup);
        if (a.grapple === 'shoot') return mk(lerpPose(stance, POSES.shoot, k));
        if (a.grapple === 'clinchEntry') return mk(lerpPose(stance, POSES.clinchReach, k));
        if (a.grapple === 'pullGuard') return mk(lerpPose(POSES.clinch, POSES.sitUp, k));
        const anim = a.td?.anim ?? 'bodyLock';
        return mk(lerpPose(POSES.clinch, POSES[anim] ?? POSES.bodyLock, k));
      }
      case 'walk': {
        const back = a.dir !== f.facing;
        return mk(walkPose(base, f.actionTicks, back));
      }
      case 'down':
        return mk(POSES.down, SPRINGS.ground);
      default:
        return mk(bob(base, t + f.side * 20), SPRINGS.idle);
    }
  }
}

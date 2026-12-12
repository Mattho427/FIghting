import type { MoveDef } from '../../sim/types';
import { POSES } from '../poses';
import { lerpPose, withAngles, type Pose, type SegmentId } from '../skeleton';

/** Wie ein Treffer den Körper bewegt: Gerade (Kopf nach hinten), Haken (Kopf zur Seite), Körper, tief. */
export type HitClass = 'straight' | 'hook' | 'body' | 'low';

const HOOKS = new Set(['hook', 'overhand', 'roundhouse', 'elbow']);

export function hitClass(move: MoveDef): HitClass {
  if (move.height === 'low') return 'low';
  if (move.height === 'mid') return 'body';
  return HOOKS.has(move.anim) ? 'hook' : 'straight';
}

/** Geschwindigkeitsstöße (Grad bzw. px je Tick) für die Gelenkfedern; wächst mit der Wucht (gekappt bei 8). */
export function reactionImpulses(c: HitClass, strength: number): Partial<Record<SegmentId | 'x' | 'y', number>> {
  const m = 0.5 + Math.min(8, Math.max(0, strength)) / 8;
  switch (c) {
    case 'straight':
      return { head: -14 * m, torso: -6 * m, x: -1.5 * m };
    case 'hook':
      return { head: 13 * m, torso: 4 * m, uArmN: -6 * m };
    case 'body':
      return { torso: 15 * m, head: 6 * m, uArmN: 10 * m, uArmF: 10 * m, y: 1.5 * m };
    case 'low':
      return { shinN: 16 * m, thighN: -6 * m, y: 2 * m };
  }
}

/** Zielhaltung während des Treffer-Taumels, passend zur Trefferart. */
export function reactPose(base: Pose, c: HitClass, heavy: boolean): Pose {
  const k = heavy ? 1 : 0.6;
  switch (c) {
    case 'straight':
      return lerpPose(base, heavy ? POSES.hitHeavy : POSES.hit, heavy ? 1 : 0.75);
    case 'hook':
      return withAngles(base, { head: base.a.head + 24 * k, torso: base.a.torso + 8 * k, uArmN: base.a.uArmN - 10 * k }, -3 * k);
    case 'body':
      return withAngles(base, { torso: base.a.torso + 26 * k, head: base.a.head + 16 * k, uArmN: base.a.uArmN + 20 * k, uArmF: base.a.uArmF + 18 * k }, -2 * k, 6 * k);
    case 'low':
      return withAngles(base, { shinN: base.a.shinN + 22 * k, thighN: base.a.thighN - 6 * k, torso: base.a.torso - 4 * k }, -2 * k, 7 * k);
  }
}

/** Knie geben nach (bis Tick 8), dann fällt der Körper beschleunigt nach hinten (bis 26), kurzer Federer (bis 34). */
const BUCKLE = 8;
const LAND = 26;
const BOUNCE = 8;

export function fallPose(t: number, base: Pose): Pose {
  if (t < BUCKLE) return lerpPose(base, POSES.hitHeavy, t / BUCKLE);
  if (t < LAND) {
    const u = (t - BUCKLE) / (LAND - BUCKLE);
    return lerpPose(POSES.hitHeavy, POSES.down, u * u);
  }
  if (t < LAND + BOUNCE) {
    const b = Math.sin(((t - LAND) / BOUNCE) * Math.PI);
    return { ...POSES.down, y: POSES.down.y - 3.5 * b };
  }
  return POSES.down;
}

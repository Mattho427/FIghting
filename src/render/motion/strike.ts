import type { MoveDef } from '../../sim/types';
import { STRIKES } from '../poses';
import { lerpPose, type Pose, type SegmentId } from '../skeleton';

const LIMBS: SegmentId[] = ['uArmN', 'fArmN', 'uArmF', 'fArmF', 'thighN', 'shinN', 'thighF', 'shinF'];
const PARTNER: Record<string, SegmentId> = {
  uArmN: 'fArmN', fArmN: 'uArmN', uArmF: 'fArmF', fArmF: 'uArmF',
  thighN: 'shinN', shinN: 'thighN', thighF: 'shinF', shinF: 'thighF',
};

/** Anteil des Startups fürs Ausholen. */
const WINDUP = 0.3;
/** Ausholen: so weit (Grad) gehen Glied und Rumpf vom Treffer weg, so weit (px) das Becken zurück. */
const WIND_DEG = 12;
const WIND_PX = 4;
/** Gewicht aufs vordere Bein im Treffer: Grundwert plus je Schadenspunkt, höchstens DRIVE_MAX (px). */
const DRIVE_BASE = 2;
const DRIVE_PER_DAMAGE = 0.5;
const DRIVE_MAX = 9;

/** So weit (px) schiebt ein Schlag das Becken im Treffer nach vorn: schwere Schläge weiter als leichte. */
export function drivePx(move: MoveDef): number {
  return Math.min(DRIVE_MAX, DRIVE_BASE + move.damage * DRIVE_PER_DAMAGE);
}
/** Nachschwung: Anteil der Erholung, Becken weiter vor (px), Glied über das Ziel (Grad). */
const FOLLOW = 0.25;
const FOLLOW_PX = 3;
const FOLLOW_DEG = 5;

const shortest = (from: number, to: number) => (((to - from) % 360) + 540) % 360 - 180;
const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);

/** Das schlagende Glied: Arm- oder Beinsegment mit der größten Winkeländerung zwischen Stance und Treffer. */
export function strikeLimb(base: Pose, hit: Pose): SegmentId {
  let best: SegmentId = 'uArmN';
  let most = -1;
  for (const k of LIMBS) {
    const d = Math.abs(shortest(base.a[k], hit.a[k]));
    if (d > most) {
      most = d;
      best = k;
    }
  }
  return best;
}

/** Glied (und sein Partner halb) sowie Rumpf um `deg` in Schlagrichtung drehen (negativ = weg vom Treffer). */
function push(p: Pose, base: Pose, hit: Pose, limb: SegmentId, deg: number): Pose {
  const a = { ...p.a };
  const dir = (k: SegmentId, fallback: number) => Math.sign(shortest(base.a[k], hit.a[k])) || fallback;
  a[limb] += dir(limb, 1) * deg;
  a[PARTNER[limb]] += dir(PARTNER[limb], dir(limb, 1)) * deg * 0.5;
  a.torso += dir('torso', 1) * deg * 0.6;
  return { ...p, a };
}

/**
 * Haltung eines Schlags im Bild `frame`: Ausholen (Gegenbewegung), beschleunigt in den Treffer,
 * Treffer mit Gewicht nach vorn, kurzer Nachschwung, ausrollend zurück in die Stance.
 */
export function strikePose(base: Pose, move: MoveDef, frame: number, startup: number, total: number): Pose {
  const shape = STRIKES[move.anim] ?? STRIKES.jab;
  const hit = shape.hit(base);
  const limb = strikeLimb(base, hit);
  const activeEnd = startup + move.active;
  const driven: Pose = { ...hit, x: hit.x + drivePx(move) };

  if (frame < startup) {
    const t = frame / startup;
    // Ausholen: Gegenbewegung, bei Techniken mit Ausholhaltung (Kicks, Overhand) in diese hinein
    const wound = shape.chamber
      ? { ...shape.chamber(base), x: base.x - WIND_PX }
      : { ...push(base, base, hit, limb, -WIND_DEG), x: base.x - WIND_PX };
    if (t < WINDUP) return lerpPose(base, wound, Math.sin((t / WINDUP) * (Math.PI / 2)));
    // dann beschleunigt in den Treffer
    const u = (t - WINDUP) / (1 - WINDUP);
    return lerpPose(wound, driven, u * u);
  }
  if (frame < activeEnd) return driven;

  const rt = clamp01((frame - activeEnd) / Math.max(1, total - activeEnd));
  if (rt < FOLLOW) {
    const o = Math.sin((rt / FOLLOW) * Math.PI);
    const p = push(driven, base, hit, limb, FOLLOW_DEG * o);
    return { ...p, x: driven.x + FOLLOW_PX * o };
  }
  const u = (rt - FOLLOW) / (1 - FOLLOW);
  return lerpPose(driven, base, 1 - (1 - u) ** 2);
}

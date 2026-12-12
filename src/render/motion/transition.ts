import { lerpPose, type Pose, type SegmentId } from '../skeleton';

const PAIRS: [SegmentId, SegmentId, number][] = [
  // [oberes Glied, unteres Glied, Beugerichtung, wenn gestreckt]
  ['uArmN', 'fArmN', -1],
  ['uArmF', 'fArmF', -1],
  ['thighN', 'shinN', 1],
  ['thighF', 'shinF', 1],
];
/** So weit (Grad) wird ein Gelenk ganz eingezogen gebeugt. */
const FOLD = 130;

const rel = (a: number, b: number) => (((b - a) % 360) + 540) % 360 - 180;

/** Glieder angewinkelt: Unterarm zum Oberarm, Unterschenkel zum Oberschenkel (k 0..1). */
export function tuck(p: Pose, k: number, legs = true): Pose {
  if (k <= 0) return p;
  const a = { ...p.a };
  for (const [upper, lower, dir] of PAIRS) {
    if (!legs && dir > 0) continue;
    const r = rel(a[upper], a[lower]);
    const sign = Math.abs(r) < 5 ? dir : Math.sign(r);
    a[lower] = a[upper] + r + (sign * FOLD - r) * k;
  }
  return { ...p, a };
}

const smooth = (t: number) => t * t * (3 - 2 * t);
/** Wie stark in der Mitte eingezogen wird. */
const TUCK = 0.6;

/**
 * Weicher Übergang zwischen zwei sehr verschiedenen Haltungen (Stand ↔ Boden, Bodenwechsel, Würfe):
 * Mischen mit eingezogenen Gliedern in der Mitte, Becken auf einem Bogen um `arc` px nach oben.
 */
export class Transition {
  private from: Pose | null = null;
  private to: Pose | null = null;
  private t = 0;
  private ticks = 1;
  private arc = 0;
  private legs = true;

  /** `legs` false: Übergang im Stand (Clinch), nur die Arme ziehen ein, die Beine tragen weiter. */
  start(from: Pose, to: Pose, ticks: number, arc = 0, legs = true): void {
    this.from = { x: from.x, y: from.y, a: { ...from.a } };
    this.to = to;
    this.t = 0;
    this.ticks = Math.max(1, ticks);
    this.arc = arc;
    this.legs = legs;
  }

  get active(): boolean {
    return this.from !== null;
  }

  /** Haltung im aktuellen Tick; `to` ersetzt das Ziel, falls es sich bewegt. Ohne laufenden Übergang: null. */
  at(to?: Pose): Pose | null {
    if (!this.from || !this.to) return null;
    const u = this.t / this.ticks;
    const mixed = lerpPose(this.from, to ?? this.to, smooth(u));
    const s = Math.sin(u * Math.PI);
    const p = tuck(mixed, TUCK * s, this.legs);
    return { ...p, y: p.y - this.arc * s };
  }

  step(): void {
    if (!this.from) return;
    this.t++;
    if (this.t > this.ticks) {
      this.from = null;
      this.to = null;
    }
  }
}

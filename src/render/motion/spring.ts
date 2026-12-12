import { SEGMENTS, type Pose, type SegmentId } from '../skeleton';

/** Gedämpfte Feder je Tick: k = Steifigkeit, d = Dämpfung (Anteil der Geschwindigkeit, der je Tick verloren geht). */
export interface SpringParams {
  k: number;
  d: number;
  /** Größte erlaubte Abweichung in Grad nach dem Schritt (für „nie hinterherhinken“). */
  bind?: number;
  /** Größte Drehung je Tick (Grad), damit eine Bindung nicht ruckartig heranreißt. */
  maxStep?: number;
}

/** Abgestimmte Federn: Schläge steif mit leichtem Nachschwingen, Ruhe weich, Treffer federnd. */
export const SPRINGS: Record<'idle' | 'guard' | 'strike' | 'react' | 'ground', SpringParams> = {
  idle: { k: 0.08, d: 0.5 },
  guard: { k: 0.2, d: 0.75 },
  strike: { k: 0.5, d: 0.7, bind: 6 },
  react: { k: 0.12, d: 0.32, maxStep: 24 },
  ground: { k: 0.06, d: 0.42 },
};

type Channel = SegmentId | 'x' | 'y';

const shortest = (from: number, to: number) => {
  let d = (((to - from) % 360) + 540) % 360 - 180;
  if (d === -180) d = 180;
  return d;
};

/** Eine Haltung mit Trägheit: jedes Gelenk und das Becken folgen ihrem Ziel über eine Feder. */
export class PoseSpring {
  pose: Pose;
  private vel: Record<Channel, number>;

  constructor(p: Pose) {
    this.pose = { x: p.x, y: p.y, a: { ...p.a } };
    this.vel = { x: 0, y: 0 } as Record<Channel, number>;
    for (const k of SEGMENTS) this.vel[k] = 0;
  }

  step(target: Pose, sp: SpringParams, only?: SegmentId[]): void {
    const segs = only ?? SEGMENTS;
    for (const k of segs) {
      const e = shortest(this.pose.a[k], target.a[k]);
      this.vel[k] = this.vel[k] * (1 - sp.d) + sp.k * e;
      let a = this.pose.a[k] + this.vel[k];
      if (sp.bind !== undefined) {
        const off = shortest(target.a[k], a);
        if (Math.abs(off) > sp.bind) {
          a = target.a[k] + Math.sign(off) * sp.bind;
          this.vel[k] = 0;
        }
      }
      if (sp.maxStep !== undefined) {
        const moved = a - this.pose.a[k];
        if (Math.abs(moved) > sp.maxStep) {
          a = this.pose.a[k] + Math.sign(moved) * sp.maxStep;
          this.vel[k] = Math.sign(moved) * sp.maxStep;
        }
      }
      this.pose.a[k] = a;
    }
    if (only) return;
    for (const c of ['x', 'y'] as const) {
      const e = target[c] - this.pose[c];
      this.vel[c] = this.vel[c] * (1 - sp.d) + sp.k * e;
      this.pose[c] += this.vel[c];
    }
  }

  /** Geschwindigkeitsstoß (Grad bzw. px je Tick), z. B. bei einem Treffer; `maxV` kappt die Geschwindigkeit (Serien). */
  impulse(ch: Channel, v: number, maxV = Infinity): void {
    this.vel[ch] = Math.max(-maxV, Math.min(maxV, this.vel[ch] + v));
  }

  /** Sofort auf eine Haltung setzen, ohne Schwung. */
  snap(p: Pose): void {
    this.pose = { x: p.x, y: p.y, a: { ...p.a } };
    for (const k of Object.keys(this.vel) as Channel[]) this.vel[k] = 0;
  }
}

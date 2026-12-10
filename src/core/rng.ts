export interface Rng {
  seed: number;
}

/** mulberry32: schneller, deterministischer Zufall in [0, 1). */
export function random(r: Rng): number {
  r.seed = (r.seed + 0x6d2b79f5) | 0;
  let t = r.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

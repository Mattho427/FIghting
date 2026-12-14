import { RING_DEPTH } from '../sim/depth';
import { FLOOR_Y } from './arena';

/** Der Ringrichter steht hinten im Ring. */
export const REFEREE_Z = RING_DEPTH + 6;

/** Versatz (Welt-px, − = höher) und Maßstab für eine Tiefe im Ring. */
export function depthOf(z: number): { dy: number; s: number } {
  return { dy: 0 - z, s: 1 - z * 0.0022 };
}

/** Zeichnet `draw` in der Tiefe `z`: versetzt und skaliert um den Fußpunkt (x, FLOOR_Y). */
export function withDepth(ctx: CanvasRenderingContext2D, x: number, z: number, draw: () => void): void {
  if (z === 0) {
    draw();
    return;
  }
  const d = depthOf(z);
  ctx.save();
  ctx.translate(x, FLOOR_Y + d.dy);
  ctx.scale(d.s, d.s);
  ctx.translate(-x, -FLOOR_Y);
  draw();
  ctx.restore();
}

/** Ein Punkt (Welt) einer Figur an `ax` in der Tiefe `z`, wie er gezeichnet wird. */
export function atDepth(ax: number, z: number, p: { x: number; y: number }): { x: number; y: number } {
  const d = depthOf(z);
  return { x: ax + (p.x - ax) * d.s, y: FLOOR_Y + d.dy + (p.y - FLOOR_Y) * d.s };
}

/** Hinten zuerst; gleiche Tiefe behält ihre Reihenfolge (Clinch-Teile). */
export function byDepth<T extends { z?: number }>(figs: T[]): T[] {
  return figs
    .map((f, i) => ({ f, i }))
    .sort((a, b) => (b.f.z ?? 0) - (a.f.z ?? 0) || a.i - b.i)
    .map((e) => e.f);
}

import { mix, shade } from './color';
import type { Vec } from './skeleton';

/** Umrissbreite der Figuren. */
export const LINE = 2.2;

export interface LimbShape {
  /** Breite am Anfang, an der dicksten Stelle (bei mid) und am Ende. */
  w0: number;
  wm: number;
  w1: number;
  /** Lage der dicksten Stelle (0..1). */
  mid: number;
  /** Zusätzlicher Muskelbauch auf einer Seite (px), side +1/-1 relativ zur Normalen. */
  bulge?: number;
  side?: 1 | -1;
  /** Abschluss am Anfang / Ende: rund (Gelenk) oder gerade (Saum). */
  cap0?: 'round' | 'flat';
  cap1?: 'round' | 'flat';
}

export interface Shading {
  fill: string;
  line: string | null;
}

const add = (a: Vec, b: Vec, k = 1): Vec => ({ x: a.x + b.x * k, y: a.y + b.y * k });

/** Normale (links von a→b) und Einheitsrichtung. */
export function frame(a: Vec, b: Vec): { d: Vec; n: Vec; len: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  return { d: { x: dx / len, y: dy / len }, n: { x: -dy / len, y: dx / len }, len };
}

/** Füllung mit Licht von oben: die obere Seite heller, die untere dunkler, quer zur Achse. */
export function litFill(ctx: CanvasRenderingContext2D, center: Vec, n: Vec, half: number, base: string): CanvasGradient {
  const up = n.y <= 0 ? 1 : -1;
  const g = ctx.createLinearGradient(center.x + n.x * half * up, center.y + n.y * half * up, center.x - n.x * half * up, center.y - n.y * half * up);
  for (const [o, c] of lightStops(base)) g.addColorStop(o, c);
  return g;
}

/**
 * Licht von der Lampe oben: helle Kante oben, Kernschatten, darunter etwas Rücklicht von der Matte.
 * Gilt für Glieder, Rumpf und Kopf (0 = oben, 1 = unten).
 */
export function lightStops(base: string): [number, string][] {
  return [
    [0, mix(base, '#ffffff', 0.26)],
    [0.12, mix(base, '#ffffff', 0.1)],
    [0.42, base],
    [0.82, shade(base, 0.64)],
    [1, shade(base, 0.74)],
  ];
}

function limbPath(ctx: CanvasRenderingContext2D, a: Vec, b: Vec, s: LimbShape): void {
  const { d, n, len } = frame(a, b);
  const m = add(a, d, len * s.mid);
  const bulge = s.bulge ?? 0;
  const side = s.side ?? 1;
  const halfM = (k: 1 | -1) => s.wm / 2 + (k === side ? bulge : 0);
  const ctrl = (p0: Vec, pm: Vec, p1: Vec): Vec => ({ x: 2 * pm.x - (p0.x + p1.x) / 2, y: 2 * pm.y - (p0.y + p1.y) / 2 });
  const L0 = add(a, n, s.w0 / 2), Lm = add(m, n, halfM(1)), L1 = add(b, n, s.w1 / 2);
  const R0 = add(a, n, -s.w0 / 2), Rm = add(m, n, -halfM(-1)), R1 = add(b, n, -s.w1 / 2);
  const ang = Math.atan2(n.y, n.x);
  ctx.beginPath();
  ctx.moveTo(L0.x, L0.y);
  const cl = ctrl(L0, Lm, L1);
  ctx.quadraticCurveTo(cl.x, cl.y, L1.x, L1.y);
  if ((s.cap1 ?? 'round') === 'round') ctx.arc(b.x, b.y, s.w1 / 2, ang, ang - Math.PI, true);
  else ctx.lineTo(R1.x, R1.y);
  const cr = ctrl(R1, Rm, R0);
  ctx.quadraticCurveTo(cr.x, cr.y, R0.x, R0.y);
  if ((s.cap0 ?? 'round') === 'round') ctx.arc(a.x, a.y, s.w0 / 2, ang + Math.PI, ang, true);
  else ctx.lineTo(L0.x, L0.y);
  ctx.closePath();
}

/** Ein Körperteil mit Muskelform, Licht von oben und Umriss. */
export function limb(ctx: CanvasRenderingContext2D, a: Vec, b: Vec, s: LimbShape, c: Shading): void {
  const { n, len } = frame(a, b);
  limbPath(ctx, a, b, s);
  if (c.line) {
    ctx.strokeStyle = c.line;
    ctx.lineWidth = LINE * 2;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  const mid = add(a, { x: (b.x - a.x) / len, y: (b.y - a.y) / len }, len * s.mid);
  ctx.fillStyle = litFill(ctx, mid, n, Math.max(s.w0, s.wm, s.w1) / 2 + (s.bulge ?? 0), c.fill);
  ctx.fill();
}

/** Feine Linie (Muskeltrennung, Falte) als Bogen von p0 über c nach p1. */
export function crease(ctx: CanvasRenderingContext2D, p0: Vec, c: Vec, p1: Vec, color: string, w = 1.4): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.quadraticCurveTo(c.x, c.y, p1.x, p1.y);
  ctx.stroke();
}

/** Gedrehte Ellipse. */
export function oval(ctx: CanvasRenderingContext2D, c: Vec, rx: number, ry: number, rot: number): void {
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2);
}

export { add };

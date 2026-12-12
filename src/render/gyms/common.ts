import { random } from '../../core/rng';
import { cachedLayer, matFloor } from '../texture';
import type { Outfit } from '../../sim/types';
import { FLOOR_Y, VIEW_H, VIEW_W } from '../arena';
import { shade } from '../color';
import { drawFigure, type FigureLook } from '../figure';
import { FONT } from '../hud';
import { PAIRS, type StrikeShape } from '../poses';
import { lerpPose, solvePose, type Pose } from '../skeleton';

export { FLOOR_Y, VIEW_H, VIEW_W };
/** Unterkante der Wand / hintere Bodenkante (wie in der Arena). */
export const WALL_BOTTOM = 560;

export function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/** Senkrechter Verlauf über ein Rechteck. */
export function vgrad(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, stops: [number, string][]): void {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  for (const [o, c] of stops) g.addColorStop(o, c);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

export function line(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w: number, color: string, cap: CanvasLineCap = 'round'): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = cap;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

export function poly(ctx: CanvasRenderingContext2D, pts: [number, number][], fill: string, edge?: string, w = 2): void {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (const [x, y] of pts.slice(1)) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = w;
    ctx.stroke();
  }
}

export function disc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string, rot = 0): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2);
  ctx.fill();
}

/** Weiches Licht (rgb als "r, g, b"). */
export function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: string, a: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb}, ${a})`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Lichtkegel von oben nach unten. */
export function cone(ctx: CanvasRenderingContext2D, x: number, y: number, top: number, bottom: number, y1: number, rgb: string, a: number): void {
  const g = ctx.createLinearGradient(0, y, 0, y1);
  g.addColorStop(0, `rgba(${rgb}, ${a})`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - top, y);
  ctx.lineTo(x + top, y);
  ctx.lineTo(x + bottom, y1);
  ctx.lineTo(x - bottom, y1);
  ctx.closePath();
  ctx.fill();
}

/** Matte in Perspektive (wie in der Arena), optional mit Rand. */
export function mat(ctx: CanvasRenderingContext2D, color: string, edge: string | null, y0 = 600, y1 = 700, x0 = 150, x1 = 1130): void {
  const spread = ((x0 - 60) * (y1 - y0)) / 100;
  poly(ctx, [[x0, y0], [x1, y0], [x1 + spread, y1], [x0 - spread, y1]], color, edge ?? undefined, 3);
}

/** Langsames Hin- und Herschwingen, -1..1. */
export function osc(t: number, period: number, phase = 0): number {
  return Math.sin((t / period) * Math.PI * 2 + phase);
}

/** Phase 0..1 eines Zyklus. */
export function cyc(t: number, period: number, offset = 0): number {
  const p = ((t + offset) % period) / period;
  return p < 0 ? p + 1 : p;
}

/** Schlag-Hüllkurve: schnell raus, langsamer zurück, dann Pause. 0..1 */
export function punch(p: number): number {
  if (p < 0.12) return p / 0.12;
  if (p < 0.32) return 1 - (p - 0.12) / 0.2;
  return 0;
}

/** Schlag oder Tritt aus der Stance, Phase p 0..1 (mit Ausholen, falls die Technik eins hat). */
export function strikePose(stance: Pose, s: StrikeShape, p: number): Pose {
  const hit = s.hit(stance);
  if (!s.chamber) return lerpPose(stance, hit, punch(p));
  const ch = s.chamber(stance);
  if (p < 0.14) return lerpPose(stance, ch, p / 0.14);
  if (p < 0.26) return lerpPose(ch, hit, (p - 0.14) / 0.12);
  if (p < 0.46) return lerpPose(hit, stance, (p - 0.26) / 0.2);
  return stance;
}

/** Phase, in der strikePose trifft. */
export function impactAt(s: StrikeShape): number {
  return s.chamber ? 0.26 : 0.12;
}

/** Ticks seit dem letzten Treffer eines Zyklus (für nachschwingende Ziele). */
export function sinceImpact(t: number, period: number, s: StrikeShape): number {
  const d = cyc(t, period) * period - impactAt(s) * period;
  return d < 0 ? d + period : d;
}

/** Gedämpftes Nachschwingen nach einem Treffer. */
export function wobble(since: number, decay: number, period: number, amp: number): number {
  return Math.exp(-since / decay) * Math.sin((since / period) * Math.PI * 2) * amp;
}

/** Wanduhr; Zeiger laufen mit t. */
export function clock(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, t: number, face = '#f5f5f0', rim = '#37474f'): void {
  disc(ctx, x, y, r + 3, rim);
  disc(ctx, x, y, r, face);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    line(ctx, x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8, x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92, i % 3 ? 1 : 2, rim);
  }
  const sec = (t / 60) * (Math.PI / 30) - Math.PI / 2;
  const min = (t / 3600) * (Math.PI / 30) + 1.2;
  const hour = min / 12 - 2.1;
  line(ctx, x, y, x + Math.cos(hour) * r * 0.5, y + Math.sin(hour) * r * 0.5, 3, '#222');
  line(ctx, x, y, x + Math.cos(min) * r * 0.75, y + Math.sin(min) * r * 0.75, 2, '#222');
  line(ctx, x, y, x + Math.cos(sec) * r * 0.85, y + Math.sin(sec) * r * 0.85, 1, '#c62828');
  disc(ctx, x, y, 2, '#222');
}

/** Fester Zufall für Deko (gleich bei jedem Bild). */
export function seeded(seed: number): () => number {
  const r = { seed };
  return () => random(r);
}

/** Look für Statisten im Hintergrund: abgedunkelt, damit die Kämpfer vorne lesbar bleiben. */
export function extra(outfit: Outfit, dim = 0.62, accessories?: FigureLook['accessories']): FigureLook {
  const o: Outfit = {
    ...outfit,
    skin: shade(outfit.skin, dim),
    hair: shade(outfit.hair, dim),
    topColor: shade(outfit.topColor, dim),
    bottomColor: shade(outfit.bottomColor, dim),
    accent: shade(outfit.accent, dim),
  };
  return { outfit: o, colors: { topColor: o.topColor, bottomColor: o.bottomColor, accent: o.accent }, accessories };
}

/** Figur im Hintergrund: kleiner (scale) und an (x, y) mit den Füßen auf y. */
export function figure(ctx: CanvasRenderingContext2D, pose: Pose, x: number, y: number, mirror: 1 | -1, look: FigureLook, scale = 0.74): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  drawFigure(ctx, solvePose(pose, 0, 0, mirror), look);
  ctx.restore();
}

/** Bodenpaar (Guard, Side Control …) wie in der Galerie, verkleinert. */
export function groundPair(ctx: CanvasRenderingContext2D, name: string, next: string, k: number, x: number, y: number,
  top: FigureLook, bottom: FigureLook, scale = 0.7): void {
  const a = PAIRS[name];
  const b = PAIRS[next] ?? a;
  const tp = lerpPose(a.top, b.top, k);
  const bp = lerpPose(a.bottom, b.bottom, k);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const first = a.topFirst ? { pose: tp, look: top } : { pose: bp, look: bottom };
  const second = a.topFirst ? { pose: bp, look: bottom } : { pose: tp, look: top };
  const j1 = solvePose(first.pose, 0, 0, 1);
  drawFigure(ctx, j1, first.look, a.split ? 'back' : 'all');
  drawFigure(ctx, solvePose(second.pose, 0, 0, 1), second.look);
  if (a.split) drawFigure(ctx, j1, first.look, 'front');
  ctx.restore();
}

/** Schatten unter Hintergrundfiguren. */
export function shadow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, a = 0.35): void {
  ellipse(ctx, x, y + 2, w, w * 0.18, `rgba(0,0,0,${a})`);
}

export function label(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string,
  o: { font?: string; rotate?: number; glow?: string; align?: CanvasTextAlign; alpha?: number } = {}): void {
  ctx.save();
  ctx.translate(x, y);
  if (o.rotate) ctx.rotate(o.rotate);
  ctx.globalAlpha = o.alpha ?? 1;
  ctx.font = `${size}px ${o.font ?? FONT}`;
  ctx.textAlign = o.align ?? 'center';
  if (o.glow) {
    ctx.shadowColor = o.glow;
    ctx.shadowBlur = size * 0.5;
  }
  ctx.fillStyle = color;
  ctx.fillText(s, 0, 0);
  ctx.restore();
}

/** Abdunklung der Ränder, damit der Blick in die Mitte geht. */
export function vignette(ctx: CanvasRenderingContext2D, a = 0.55): void {
  const g = ctx.createRadialGradient(VIEW_W / 2, 420, 300, VIEW_W / 2, 420, 900);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${a})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

export { bricks, concrete, contactShadow, haze, lightPool, matFloor, planks, speckle, woodFloor } from '../texture';

/** Unbewegliche Wand (0 bis WALL_BOTTOM), einmal gezeichnet und danach als Bild. */
export function wallLayer(ctx: CanvasRenderingContext2D, key: string, paint: (c: CanvasRenderingContext2D) => void): void {
  cachedLayer(ctx, key, 0, 0, VIEW_W, WALL_BOTTOM, paint);
}

/** Unbeweglicher Boden (WALL_BOTTOM bis unten), einmal gezeichnet und danach als Bild. */
export function floorLayer(ctx: CanvasRenderingContext2D, key: string, paint: (c: CanvasRenderingContext2D) => void): void {
  cachedLayer(ctx, key, 0, WALL_BOTTOM, VIEW_W, VIEW_H - WALL_BOTTOM, paint);
}

/** Matte wie mat(), aber mit Bahnen, Körnung, Abrieb und sichtbarer Vorderkante. */
export function texturedMat(ctx: CanvasRenderingContext2D, color: string, edge: string | null, seed: number, y0 = 600, y1 = 700, x0 = 150, x1 = 1130): void {
  const spread = ((x0 - 60) * (y1 - y0)) / 100;
  const pts: [number, number][] = [[x0, y0], [x1, y0], [x1 + spread, y1], [x0 - spread, y1]];
  poly(ctx, [[x0 - spread, y1], [x1 + spread, y1], [x1 + spread, y1 + 6], [x0 - spread, y1 + 6]], shade(color, 0.5));
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (const [x, y] of pts.slice(1)) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.clip();
  matFloor(ctx, y0, y1, VIEW_W, { seed, base: color, plank: 150, cross: 1 });
  ctx.restore();
  if (edge) poly(ctx, pts, 'rgba(0,0,0,0)', edge, 3);
}

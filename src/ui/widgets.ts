import type { Appearance } from '../progress/types';
import { VIEW_H, VIEW_W } from '../render/arena';
import { drawFigure, type FigureLook } from '../render/figure';
import { drawGymScene } from '../render/gyms';
import { text } from '../render/hud';
import { STANCES } from '../render/poses';
import { solvePose, withAngles } from '../render/skeleton';
import type { StyleId } from '../sim/types';

export const UI_FONT = '"Helvetica Neue", Arial, sans-serif';
export const ACCENT = '#e53935';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function inRect(r: Rect, x: number, y: number): boolean {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

/** Index im Kreis weiterdrehen. */
export function wrap(i: number, d: number, n: number): number {
  return (((i + d) % n) + n) % n;
}

/** Abgedunkelte Gym-Kulisse als Hintergrund für Menüs. */
export function backdrop(ctx: CanvasRenderingContext2D, gym: StyleId, t: number, dim = 0.62): void {
  drawGymScene(ctx, gym, t);
  ctx.fillStyle = `rgba(8,6,10,${dim})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

export function heading(ctx: CanvasRenderingContext2D, s: string, sub?: string): void {
  text(ctx, s, VIEW_W / 2, 64, 54, ACCENT);
  if (sub) text(ctx, sub, VIEW_W / 2, 112, 24, '#ffffff', 'center', UI_FONT);
}

export function footer(ctx: CanvasRenderingContext2D, s: string): void {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, VIEW_H - 44, VIEW_W, 44);
  text(ctx, s, VIEW_W / 2, VIEW_H - 22, 18, '#cfcfcf', 'center', UI_FONT, false);
}

export function panel(ctx: CanvasRenderingContext2D, r: Rect, selected: boolean, alpha = 0.85): void {
  ctx.fillStyle = `rgba(18,16,20,${alpha})`;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  if (selected) {
    ctx.fillStyle = 'rgba(229,57,53,0.22)';
    ctx.fillRect(r.x, r.y, r.w, r.h);
  }
  ctx.strokeStyle = selected ? ACCENT : 'rgba(255,255,255,0.18)';
  ctx.lineWidth = selected ? 4 : 2;
  ctx.strokeRect(r.x, r.y, r.w, r.h);
}

export function button(ctx: CanvasRenderingContext2D, label: string, r: Rect, selected: boolean, size = 30): void {
  panel(ctx, r, selected);
  text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 2, size, selected ? '#ffffff' : '#bdbdbd');
}

export function appearanceLook(a: Appearance): FigureLook {
  return {
    outfit: { top: a.top, topColor: a.topColor, accent: a.accent, bottom: a.bottom, bottomColor: a.bottomColor, belt: a.belt, armbands: a.armbands, skin: a.skin, hair: a.hair },
    colors: { topColor: a.topColor, bottomColor: a.bottomColor, accent: a.accent },
  };
}

/** Kämpfer in der Grundhaltung seines Stils, leicht wippend. */
export function drawFighterIdle(ctx: CanvasRenderingContext2D, look: FigureLook, stance: string, x: number, y: number, t: number,
  scale = 1, mirror: 1 | -1 = 1): void {
  const s = STANCES[stance] ?? STANCES.boxing;
  const bob = Math.sin(t / 22) * 2;
  const pose = withAngles(s, { head: s.a.head + Math.sin(t / 40) * 2 }, 0, bob);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  drawFigure(ctx, solvePose(pose, 0, 0, mirror), look);
  ctx.restore();
}

/** Bestätigungsfrage über allem. */
export function confirmBox(ctx: CanvasRenderingContext2D, question: string, hint: string): void {
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const r = { x: VIEW_W / 2 - 300, y: VIEW_H / 2 - 110, w: 600, h: 220 };
  panel(ctx, r, true, 0.95);
  text(ctx, question, VIEW_W / 2, VIEW_H / 2 - 60, 36, '#ffffff');
  text(ctx, hint, VIEW_W / 2, VIEW_H / 2 - 14, 22, '#e0e0e0', 'center', UI_FONT, false);
}

import type { Match, Side } from '../sim/types';
import { FLOOR_Y, VIEW_H, VIEW_W } from './arena';
import { depthOf } from './depth';

/** Weltpunkt in der Bildmitte und Zoom. Bildschirm = (Welt − c) · zoom + Bildmitte. */
export interface View {
  cx: number;
  cy: number;
  zoom: number;
}

/** Stärkster Zoom (Clinch, Boden). */
export const MAX_ZOOM = 1.9;
/** Rand für Arme und Beine neben der Kämpferposition. */
const REACH = 150;
/** Bildschirmhöhe, auf der der Boden liegt. */
const FLOOR_SCREEN = 650;
const FOLLOW = 0.12;
const ZOOM_FOLLOW = 0.06;
const MAX_ZOOM_STEP = 0.03;
const MAX_PAN_STEP = 20;
/** Ab so viel Sprung eines Kämpfers in einem Tick (neue Runde, Revanche) springt die Kamera mit. */
const JUMP = 120;
const KICK_DECAY = 0.9;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Größter Zoom, bei dem beide Kämpfer mit Rand ins Bild passen. */
function fitZoom(d: number): number {
  return Math.max(1, VIEW_W / (d + 2 * REACH));
}

/** Mitte so, dass beide Kämpfer mit Rand sichtbar sind und der Ausschnitt in der Kulisse bleibt. */
function place(m: Match, zoom: number, cx: number, z = frontZ(m)): View {
  const [a, b] = m.fighters;
  const lo = Math.min(a.x, b.x);
  const hi = Math.max(a.x, b.x);
  const hw = VIEW_W / 2 / zoom;
  const hh = VIEW_H / 2 / zoom;
  // beide sichtbar …
  let x = clamp(cx, hi + REACH - hw, lo - REACH + hw);
  // … und nie über den Rand der Kulisse
  x = clamp(x, hw, VIEW_W - hw);
  // Raumtiefe: die Kamera folgt dem vorderen Kämpfer, damit seine Füße im Bild bleiben
  const dy = depthOf(z).dy;
  const y = clamp(FLOOR_Y + dy - (FLOOR_SCREEN - VIEW_H / 2) / zoom, hh, VIEW_H - hh);
  return { cx: x, cy: y, zoom };
}

/** Tiefe des vorderen Kämpfers (− = vorn). */
function frontZ(m: Match): number {
  return Math.min(m.fighters[0].z, m.fighters[1].z);
}

/** So weit gleitet die Kamera-Tiefe je Tick (Clinch gleicht die Tiefe sprunghaft an). */
const MAX_DEPTH_STEP = 4;

function distance(m: Match): number {
  return Math.abs(m.fighters[0].x - m.fighters[1].x);
}

function onGround(m: Match): boolean {
  return !!m.ground && (m.phase === 'ground' || m.phase === 'submission' || m.phase === 'over');
}

/** Ziel-Ansicht aus dem Spielzustand; `focus` schiebt zum Kämpfer hin, `kick` zoomt zusätzlich. */
export function cameraTarget(m: Match, focus: Side | null = null, kick = 0): View {
  const d = distance(m);
  const want = onGround(m) ? MAX_ZOOM : clamp(VIEW_W / (d + 560), 1, MAX_ZOOM);
  const zoom = clamp(want + kick, 1, fitZoom(d));
  const mid = onGround(m) ? m.ground!.anchorX : (m.fighters[0].x + m.fighters[1].x) / 2;
  return place(m, zoom, focus === null ? mid : m.fighters[focus].x);
}

/** Bildschirmpunkt eines Weltpunkts. */
export function toScreen(v: View, x: number, y: number): { x: number; y: number } {
  return { x: (x - v.cx) * v.zoom + VIEW_W / 2, y: (y - v.cy) * v.zoom + VIEW_H / 2 };
}

/** Sichtbarer Welt-x-Bereich. */
export function visibleX(v: View): [number, number] {
  const hw = VIEW_W / 2 / v.zoom;
  return [v.cx - hw, v.cx + hw];
}

/** Folgt den Kämpfern weich; einmal pro Spieltick `update`, gezeichnet wird `at(alpha)`. */
export class Camera {
  view: View = { cx: VIEW_W / 2, cy: VIEW_H / 2, zoom: 1 };
  private prev: View = this.view;
  /** Geglättete Ansicht ohne Ruck. */
  private base: View | null = null;
  private lastTick = -1;
  private xs: [number, number] | null = null;
  private kickV = 0;
  private focusSide: Side | null = null;
  private z: number | null = null;

  kick(amount: number): void {
    this.kickV = Math.max(this.kickV, amount);
  }

  focus(side: Side | null): void {
    this.focusSide = side;
  }

  /** `frame`: Schritt-Zähler; bleibt er gleich (Pause), bleibt die Kamera stehen. Ohne Angabe der Spieltick. */
  update(m: Match, frame = m.tick): void {
    if (frame === this.lastTick) return;
    this.lastTick = frame;
    const xs: [number, number] = [m.fighters[0].x, m.fighters[1].x];
    const jumped = !this.xs || Math.abs(xs[0] - this.xs[0]) > JUMP || Math.abs(xs[1] - this.xs[1]) > JUMP;
    this.xs = xs;
    const t = cameraTarget(m, this.focusSide);
    const fz = frontZ(m);
    this.z = jumped || this.z === null ? fz : this.z + clamp(fz - this.z, -MAX_DEPTH_STEP, MAX_DEPTH_STEP);
    const z = this.z;
    if (jumped || !this.base) this.base = place(m, t.zoom, t.cx, z);
    else {
      const b = this.base;
      const zoom = b.zoom + clamp((t.zoom - b.zoom) * ZOOM_FOLLOW, -MAX_ZOOM_STEP, MAX_ZOOM_STEP);
      const cx = b.cx + clamp((t.cx - b.cx) * FOLLOW, -MAX_PAN_STEP, MAX_PAN_STEP);
      this.base = place(m, clamp(zoom, 1, fitZoom(distance(m))), cx, z);
    }
    const kicked = clamp(this.base.zoom + this.kickV, 1, fitZoom(distance(m)));
    this.kickV *= KICK_DECAY;
    if (this.kickV < 0.001) this.kickV = 0;
    this.prev = jumped ? place(m, kicked, this.base.cx, z) : this.view;
    this.view = place(m, kicked, this.base.cx, z);
  }

  /** Mischung aus vorigem und aktuellem Tick (Zwischenbild). */
  at(alpha: number): View {
    const a = clamp(alpha, 0, 1);
    const p = this.prev;
    const c = this.view;
    return { cx: p.cx + (c.cx - p.cx) * a, cy: p.cy + (c.cy - p.cy) * a, zoom: p.zoom + (c.zoom - p.zoom) * a };
  }

  apply(ctx: CanvasRenderingContext2D, v: View): void {
    ctx.translate(VIEW_W / 2, VIEW_H / 2);
    ctx.scale(v.zoom, v.zoom);
    ctx.translate(-v.cx, -v.cy);
  }
}

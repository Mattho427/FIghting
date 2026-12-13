import { ARENA_LEFT, ARENA_RIGHT, KNOCKDOWN_TICKS } from '../sim/constants';
import type { Match, Side } from '../sim/types';
import { FLOOR_Y, drawShadow } from './arena';
import { drawFigure, type FigureLook } from './figure';
import { P, grounded, solvePose, type Pose } from './skeleton';

export type RefGesture = 'idle' | 'separate' | 'count' | 'watch' | 'waveOff' | 'raise' | 'raiseBoth' | 'boxOn';

export interface RefTarget {
  x: number;
  gesture: RefGesture;
  /** Zählzahl beim Anzählen (sonst 0). */
  count: number;
  /** Um wen es geht: der Niedergeschlagene, der Sieger. */
  side?: Side;
}

/** Ticks seit den Ereignissen, auf die der Ringrichter reagiert. */
export interface RefSince {
  /** Tick des letzten Trennens (refBreak) oder Aufstehen-Lassens (refStandup). */
  lastBreak: number;
  /** Tick, an dem zuletzt jemand nach einem Niederschlag aufstand. */
  getUp: number;
  /** Animationsschritte seit Kampfende (die Simulation steht dann). */
  overTicks: number;
}

const SEPARATE_TICKS = 40;
const BOX_ON_TICKS = 30;
const WAVE_OFF_TICKS = 90;
const MAX_STEP = 3.5;
const STOPPAGES = new Set(['KO', 'TKO', 'Submission']);

const clampX = (x: number): number => Math.max(ARENA_LEFT + 30, Math.min(ARENA_RIGHT - 30, x));
const dirTo = (from: number, to: number): number => (to >= from ? 1 : -1);

/** Wo der Ringrichter hin will und was er tut – nur aus dem Kampfzustand. */
export function refereeTarget(m: Match, since: RefSince): RefTarget {
  const [a, b] = m.fighters;
  const mid = (a.x + b.x) / 2;
  const r = m.result;
  if (r) {
    if (STOPPAGES.has(r.method) && since.overTicks < WAVE_OFF_TICKS) {
      return { x: mid, gesture: 'waveOff', count: 0, side: r.winner === null ? undefined : ((1 - r.winner) as Side) };
    }
    if (r.winner === null) return { x: mid, gesture: 'raiseBoth', count: 0 };
    const w = m.fighters[r.winner];
    const l = m.fighters[1 - r.winner];
    // neben den Sieger, auf die Seite zum Verlierer hin
    return { x: clampX(w.x + 46 * dirTo(w.x, l.x)), gesture: 'raise', count: 0, side: r.winner };
  }
  if (m.phase === 'roundBreak') return { x: ARENA_LEFT + 60, gesture: 'idle', count: 0 };
  if (m.knockdown) {
    const d = m.fighters[m.knockdown.downed];
    const o = m.fighters[1 - m.knockdown.downed];
    const count = Math.min(8, 1 + Math.floor(m.knockdown.ticks / (KNOCKDOWN_TICKS / 8)));
    return { x: clampX(d.x + 70 * dirTo(d.x, o.x)), gesture: 'count', count, side: m.knockdown.downed };
  }
  if (m.tick - since.getUp < BOX_ON_TICKS) return { x: mid, gesture: 'boxOn', count: 0 };
  if (m.tick - since.lastBreak < SEPARATE_TICKS) return { x: mid, gesture: 'separate', count: 0 };
  if (m.ground && (m.phase === 'ground' || m.phase === 'submission')) return { x: m.ground.anchorX, gesture: 'watch', count: 0 };
  if (m.clinch) return { x: m.clinch.anchorX, gesture: 'idle', count: 0 };
  return { x: mid, gesture: 'idle', count: 0 };
}

const LOOK: FigureLook = {
  outfit: { top: 'tee', topColor: '#f4f4f2', accent: '#1b1b1b', bottom: 'longPants', bottomColor: '#191919', skin: '#c99872', hair: '#3a2a20' },
  colors: { topColor: '#f4f4f2', bottomColor: '#191919', accent: '#1b1b1b' },
};

/** Haltung zur Geste; t: Animationsschritt (für Pumpen und Winken), walk: Gangphase, moving: 0..1. */
function poseFor(g: RefGesture, t: number, walk: number, moving: number): Pose {
  const sw = Math.sin(walk) * 24 * moving;
  const legs = [84 + sw, 92 + Math.max(0, sw) * 0.6, 96 - sw, 92 + Math.max(0, -sw) * 0.6] as const;
  const wave = Math.sin(t * 0.35);
  switch (g) {
    case 'separate':
      return grounded(P(0, -98, -84, -86, -4, -2, 176, 180, ...legs));
    case 'count': {
      // Arm pumpt im Takt nach unten, Oberkörper über den Niedergeschlagenen gebeugt
      const beat = (t % (KNOCKDOWN_TICKS / 8)) / (KNOCKDOWN_TICKS / 8);
      const arm = beat < 0.35 ? -40 + beat * 140 : 10;
      return grounded(P(0, -94, -66, -50, arm, arm - 10, 70, 80, 70, 100, 104, 92));
    }
    case 'watch':
      return grounded(P(-4, -84, -58, -40, 62, 90, 74, 96, 56, 112, 118, 90));
    case 'waveOff':
      return grounded(P(0, -98, -88, -84, -120 + wave * 40, -110 + wave * 60, -60 - wave * 40, -70 - wave * 60, ...legs));
    case 'raise':
      return grounded(P(0, -98, -90, -86, -96, -92, 84, 92, ...legs));
    case 'raiseBoth':
      return grounded(P(0, -98, -90, -86, -110, -100, -70, -80, ...legs));
    case 'boxOn':
      return grounded(P(0, -98, -86, -84, -10 + wave * 30, -6 + wave * 30, 84, 96, ...legs));
    default:
      return grounded(P(0, -98, -90, -88, 82, 96, 98, 88, ...legs));
  }
}

/** Der Ringrichter: geht zu seinem Ziel, zählt an, trennt, winkt ab, hebt die Hand des Siegers. */
export class Referee {
  x = (ARENA_LEFT + ARENA_RIGHT) / 2;
  target: RefTarget = { x: this.x, gesture: 'idle', count: 0 };
  private since: RefSince = { lastBreak: -9999, getUp: -9999, overTicks: 0 };
  private frame = 0;
  private walk = 0;
  private moving = 0;
  private face: 1 | -1 = 1;
  private lookAt: number = this.x;

  /** Ein Animationsschritt: Ereignisse merken, Ziel bestimmen, höchstens 3,5 px gehen. */
  update(m: Match): void {
    this.frame++;
    for (const e of m.events) {
      if (e.type === 'refBreak' || e.type === 'refStandup') this.since.lastBreak = m.tick;
      if (e.type === 'getUp') this.since.getUp = m.tick;
    }
    if (m.result) this.since.overTicks++;
    this.target = refereeTarget(m, this.since);
    const d = this.target.x - this.x;
    const step = Math.max(-MAX_STEP, Math.min(MAX_STEP, d));
    this.x += step;
    this.walk += Math.abs(step) * 0.11;
    this.moving += ((Math.abs(step) > 0.3 ? 1 : 0) - this.moving) * 0.2;
    // Blick: zu dem, um den es geht, sonst zur Mitte zwischen den Kämpfern
    const t = this.target;
    this.lookAt = t.side !== undefined ? m.fighters[t.side].x : (m.fighters[0].x + m.fighters[1].x) / 2;
    if (Math.abs(step) > 0.5) this.face = step > 0 ? 1 : -1;
    else if (Math.abs(this.lookAt - this.x) > 8) this.face = this.lookAt > this.x ? 1 : -1;
  }

  /** Große Einblendung über ihm: die Zählzahl oder „BOX!“. */
  label(): string | null {
    if (this.target.gesture === 'count') return String(this.target.count);
    if (this.target.gesture === 'boxOn') return 'BOX!';
    return null;
  }

  /** Zeichnet ihn etwas kleiner und höher (steht hinter den Kämpfern im Ring). */
  draw(ctx: CanvasRenderingContext2D): void {
    const g = this.moving > 0.5 && this.target.gesture === 'idle' ? 'idle' : this.target.gesture;
    const j = solvePose(poseFor(g, this.frame, this.walk, this.moving), this.x, FLOOR_Y, this.face);
    ctx.save();
    ctx.translate(this.x, FLOOR_Y - 14);
    ctx.scale(0.92, 0.92);
    ctx.translate(-this.x, -FLOOR_Y);
    drawShadow(ctx, this.x, 30);
    drawFigure(ctx, j, LOOK);
    // Fliege: zwei kleine Dreiecke am Hals
    const nx = j.neck.x;
    const ny = j.neck.y + 4;
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.moveTo(nx, ny);
    ctx.lineTo(nx - 6, ny - 3.5);
    ctx.lineTo(nx - 6, ny + 3.5);
    ctx.closePath();
    ctx.moveTo(nx, ny);
    ctx.lineTo(nx + 6, ny - 3.5);
    ctx.lineTo(nx + 6, ny + 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

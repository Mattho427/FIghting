import { ARENA_LEFT, ARENA_RIGHT, KNOCKDOWN_TICKS } from '../sim/constants';
import { arenaLeft, arenaRight } from '../sim/venue';
import type { Match, Side } from '../sim/types';
import { FLOOR_Y } from './arena';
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

/** Hält ihn 30 px innerhalb der Grenzen des Schauplatzes. */
const clampX = (m: Match, x: number): number => Math.max(arenaLeft(m) + 30, Math.min(arenaRight(m) - 30, x));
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
    return { x: clampX(m, w.x + 46 * dirTo(w.x, l.x)), gesture: 'raise', count: 0, side: r.winner };
  }
  if (m.phase === 'roundBreak') return { x: arenaLeft(m) + 60, gesture: 'idle', count: 0 };
  if (m.knockdown) {
    const d = m.fighters[m.knockdown.downed];
    const o = m.fighters[1 - m.knockdown.downed];
    const count = Math.min(8, 1 + Math.floor(m.knockdown.ticks / (KNOCKDOWN_TICKS / 8)));
    return { x: clampX(m, d.x + 70 * dirTo(d.x, o.x)), gesture: 'count', count, side: m.knockdown.downed };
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

/** Animationsphasen, gerastert (damit sich gezeichnete Haltungen wiederholen und zwischengespeichert werden können). */
interface Phases {
  /** 0..1 im Zähltakt. */
  beat: number;
  /** -1..1: Winken. */
  wave: number;
  /** Gangphase (Bogenmaß) und ob er gerade geht (0 oder 1). */
  walk: number;
  moving: number;
}

const BEAT_STEPS = 6;
const WAVE_STEPS = 8;
const WALK_STEPS = 8;

/** Rastert die Phasen eines Animationsschritts. */
function phasesAt(frame: number, walk: number, moving: boolean): Phases {
  const period = KNOCKDOWN_TICKS / 8;
  const beat = Math.floor(((frame % period) / period) * BEAT_STEPS) / BEAT_STEPS;
  const w = Math.floor((((frame * 0.35) / (Math.PI * 2)) % 1) * WAVE_STEPS) / WAVE_STEPS;
  const wk = moving ? Math.floor(((walk / (Math.PI * 2)) % 1) * WALK_STEPS) / WALK_STEPS : 0;
  return { beat, wave: Math.sin(w * Math.PI * 2), walk: wk * Math.PI * 2, moving: moving ? 1 : 0 };
}

/** Haltung zur Geste. */
function poseFor(g: RefGesture, ph: Phases): Pose {
  const sw = Math.sin(ph.walk) * 24 * ph.moving;
  const legs = [84 + sw, 92 + Math.max(0, sw) * 0.6, 96 - sw, 92 + Math.max(0, -sw) * 0.6] as const;
  const wave = ph.wave;
  switch (g) {
    case 'separate':
      return grounded(P(0, -98, -84, -86, -4, -2, 176, 180, ...legs));
    case 'count': {
      // Arm pumpt im Takt nach unten, Oberkörper über den Niedergeschlagenen gebeugt
      const arm = ph.beat < 0.35 ? -40 + ph.beat * 140 : 10;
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

/** Zeichnet ihn mit den Füßen im Ursprung. */
function paintReferee(ctx: CanvasRenderingContext2D, g: RefGesture, ph: Phases, face: 1 | -1): void {
  const j = solvePose(poseFor(g, ph), 0, 0, face);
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
}

/** Zwischenspeicher fertig gezeichneter Haltungen (eine Figur kostet so viel wie ein Kämpfer). */
const sprites = new Map<string, HTMLCanvasElement>();
const MAX_SPRITES = 40;
/** Rahmen um die Figur, Füße im Ursprung. */
const BOX = { x: -115, y: -285, w: 230, h: 305 };

function drawCached(ctx: CanvasRenderingContext2D, g: RefGesture, ph: Phases, face: 1 | -1): void {
  if (typeof document === 'undefined' || typeof ctx.getTransform !== 'function') {
    paintReferee(ctx, g, ph, face);
    return;
  }
  const t = ctx.getTransform();
  const scale = Math.min(2, Math.max(1, Math.ceil(Math.hypot(t.a, t.b) * 4) / 4));
  const key = `${g}|${face}|${ph.beat}|${ph.wave.toFixed(3)}|${ph.walk.toFixed(3)}|${ph.moving}|${scale}`;
  let c = sprites.get(key);
  if (c) {
    sprites.delete(key);
  } else {
    c = document.createElement('canvas');
    c.width = Math.ceil(BOX.w * scale);
    c.height = Math.ceil(BOX.h * scale);
    const cc = c.getContext('2d');
    if (!cc) {
      paintReferee(ctx, g, ph, face);
      return;
    }
    cc.setTransform(scale, 0, 0, scale, -BOX.x * scale, -BOX.y * scale);
    paintReferee(cc, g, ph, face);
    while (sprites.size >= MAX_SPRITES) sprites.delete(sprites.keys().next().value!);
  }
  sprites.set(key, c);
  ctx.drawImage(c, BOX.x, BOX.y, BOX.w, BOX.h);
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
    this.x = Math.max(arenaLeft(m), Math.min(arenaRight(m), this.x + step));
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
    const g = this.target.gesture;
    // Gesten, die nichts mit den Armen anfangen, brauchen keine eigene Phase
    const ph = phasesAt(g === 'count' || g === 'waveOff' || g === 'boxOn' ? this.frame : 0, this.walk, this.moving > 0.5);
    ctx.save();
    ctx.translate(this.x, FLOOR_Y - 14);
    ctx.scale(0.92, 0.92);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 30, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    drawCached(ctx, g, ph, this.face);
    ctx.restore();
  }
}

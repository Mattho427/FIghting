import { FLOOR_Y } from './arena';
import type { MatchEvent } from '../sim/types';
import type { Joints, Vec } from './skeleton';

/** Die zwei Lampen über dem Ring (x) und die Höhe, aus der ihr Licht kommt. */
export const LAMPS: readonly number[] = [380, 900];
export const LAMP_Y = 60;

/** So weit (px) darf ein Schattenpunkt neben seinem Gelenk liegen. */
const SHADOW_REACH = 260;

/**
 * Wo das Licht einer Lampe ein Gelenk auf die Matte wirft: von der Lampe weg, mit der Höhe länger,
 * etwas zum Zuschauer hin (die Matte ist in Perspektive).
 */
export function shadowPoint(p: Vec, lampX: number): Vec {
  const h = Math.max(0, FLOOR_Y - p.y);
  const k = (FLOOR_Y - LAMP_Y) / Math.max(40, p.y - LAMP_Y);
  const x = lampX + (p.x - lampX) * k;
  return { x: Math.max(p.x - SHADOW_REACH, Math.min(p.x + SHADOW_REACH, x)), y: Math.min(FLOOR_Y + 40, FLOOR_Y + 4 + 0.08 * h) };
}

/** Deckkraft des Schattens einer Lampe: je weiter weg, desto blasser. */
export function lampShadowAlpha(pelvisX: number, lampX: number): number {
  return 0.3 * Math.max(0, 1 - Math.abs(pelvisX - lampX) / 760);
}

const LIMBS: (keyof Joints)[][] = [
  ['shoulder', 'elbowN', 'handN'],
  ['shoulder', 'elbowF', 'handF'],
  ['pelvis', 'kneeN', 'footN', 'toeN'],
  ['pelvis', 'kneeF', 'footF', 'toeF'],
  ['pelvis', 'neck'],
];

/** Schatten eines Kämpfers von beiden Lampen: je Lampe ein Strich (Glieder) und eine Fläche (Rumpf, Kopf). */
export function drawLampShadows(ctx: CanvasRenderingContext2D, j: Joints): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const lx of LAMPS) {
    const a = lampShadowAlpha(j.pelvis.x, lx);
    if (a < 0.01) continue;
    const at = (k: keyof Joints): Vec => shadowPoint(j[k] as Vec, lx);
    const color = `rgba(0,0,0,${a.toFixed(3)})`;
    ctx.beginPath();
    for (const chain of LIMBS) {
      const p0 = at(chain[0]);
      ctx.moveTo(p0.x, p0.y);
      for (const k of chain.slice(1)) {
        const p = at(k);
        ctx.lineTo(p.x, p.y);
      }
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 15;
    ctx.stroke();
    // Rumpf als breites Band, Kopf als Kreis
    const pe = at('pelvis'), ne = at('neck'), he = at('head');
    const dx = ne.x - pe.x, dy = ne.y - pe.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = (-dy / len) * 11, ny = (dx / len) * 11;
    ctx.beginPath();
    ctx.moveTo(pe.x + nx, pe.y + ny);
    ctx.lineTo(ne.x + nx, ne.y + ny);
    ctx.lineTo(ne.x - nx, ne.y - ny);
    ctx.lineTo(pe.x - nx, pe.y - ny);
    ctx.closePath();
    ctx.moveTo(he.x + 13, he.y);
    ctx.ellipse(he.x, he.y, 13, 6, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
}

/** Kegel einer Lampe: oben 20 px halb breit, unten (FLOOR_Y + 40) 330 px. */
function coneHalf(y: number): number {
  return 20 + (310 * (y - LAMP_Y)) / (FLOOR_Y + 40 - LAMP_Y);
}

/** Wie tief ein Punkt im Lichtkegel liegt: 1 in der Mitte, 0 am Rand und außerhalb. */
export function inCone(x: number, y: number, lampX: number): number {
  if (y < LAMP_Y || y > FLOOR_Y + 40) return 0;
  return Math.max(0, 1 - Math.abs(x - lampX) / coneHalf(y));
}

const MOTES_PER_LAMP = 22;
const MOTE_TOP = 80;
const MOTE_SPAN = 460;
const hash = (n: number): number => {
  const v = Math.sin(n * 12.9898) * 43758.5453;
  return v - Math.floor(v);
};

/** Staubkörner im Licht: feste Bahn aus dem Index, treiben langsam abwärts und seitwärts (t in Ticks). */
export function motes(t: number): { x: number; y: number; a: number }[] {
  const out: { x: number; y: number; a: number }[] = [];
  LAMPS.forEach((lx, li) => {
    for (let i = 0; i < MOTES_PER_LAMP; i++) {
      const id = li * 100 + i + 1;
      const h1 = hash(id), h2 = hash(id + 0.31), h3 = hash(id + 0.67);
      const fall = 0.12 + 0.22 * h2;
      const y = MOTE_TOP + ((h1 * MOTE_SPAN + t * fall) % MOTE_SPAN);
      const x = lx + (h3 * 2 - 1) * coneHalf(y) * 0.85 + Math.sin(t * 0.011 + id) * 14;
      const twinkle = 0.55 + 0.45 * Math.sin(t * 0.05 + id * 1.7);
      out.push({ x, y, a: inCone(x, y, lx) * twinkle });
    }
  });
  return out;
}

/** Höhe der Schwaden im Verhältnis zu ihrer Grundgröße. */
const HAZE_FLAT = 0.32;

/** Eine Dunstschwade: Mitte, halbe Breite und Höhe, Deckkraft, zu welcher Lampe sie gehört. */
export interface Swath {
  lx: number;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  a: number;
}

/**
 * Zwei flache Schwaden je Lampe, die in 20 bis 40 Sekunden hin und her treiben.
 * Sie bleiben ganz in ihrem Kegel, damit kein Beschnitt nötig ist (der kostet Zeit).
 */
export function hazeSwaths(t: number): Swath[] {
  const out: Swath[] = [];
  LAMPS.forEach((lx, li) => {
    for (let k = 0; k < 2; k++) {
      const period = (1200 + 600 * k + 300 * li) / (2 * Math.PI);
      const cy = 190 + 120 * k + Math.sin(t / (period * 1.7) + li) * 25;
      const half = coneHalf(cy);
      const size = 110 + 30 * k;
      const rx = Math.min(size, 0.65 * half);
      const reach = Math.min(60 + 40 * k, 0.9 * half - rx);
      const cx = lx + Math.sin(t / period + k * 2.1) * reach;
      const a = 0.05 + 0.04 * (0.5 + 0.5 * Math.sin(t / (period * 0.8) + k + li));
      out.push({ lx, cx, cy, rx, ry: HAZE_FLAT * size, a });
    }
  });
  return out;
}

/** Dunstschwaden und Staub, nur im Licht der Lampen. */
export function drawHaze(ctx: CanvasRenderingContext2D, t: number): void {
  for (const w of hazeSwaths(t)) {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, w.rx);
    g.addColorStop(0, `rgba(205, 190, 170, ${w.a.toFixed(3)})`);
    g.addColorStop(1, 'rgba(205, 190, 170, 0)');
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(w.cx, w.cy);
    ctx.scale(1, w.ry / w.rx);
    ctx.fillRect(-w.rx, -w.rx, w.rx * 2, w.rx * 2);
    ctx.restore();
  }
  // Staub in drei Helligkeitsstufen
  const all = motes(t);
  for (const [lo, hi, alpha] of [[0.05, 0.35, 0.3], [0.35, 0.65, 0.55], [0.65, 2, 0.85]] as const) {
    ctx.fillStyle = `rgba(255, 236, 200, ${alpha})`;
    ctx.beginPath();
    for (const m of all) if (m.a >= lo && m.a < hi) ctx.rect(m.x - 1, m.y - 1, 2, 2);
    ctx.fill();
  }
}

/** Ein Blitz im Publikum (Weltkoordinaten), `life` in Ticks. */
export interface Flash {
  x: number;
  y: number;
  life: number;
  max: number;
}

const FLASH_LIFE = 9;
const FLASH_X: [number, number] = [60, 1220];
const FLASH_Y: [number, number] = [410, 530];

/** Wie viele Blitze ein Ereignis auslöst und über wie viele Ticks sie sich verteilen. */
function flashesFor(e: MatchEvent): [number, number] {
  if ((e.type === 'hit' || e.type === 'counter') && (e.strength ?? 0) >= 7) return [2, 12];
  if ((e.type === 'hit' || e.type === 'counter') && (e.strength ?? 0) >= 4) return [1, 12];
  if (e.type === 'knockdown') return [5, 12];
  if (e.type === 'liverShot' || e.type === 'legBuckle') return [4, 12];
  if (e.type === 'ko') return [12, 60];
  return [0, 0];
}

/** Kamerablitze im Publikum bei großen Momenten; `rand` ist austauschbar (Tests). */
export class Flashes {
  private pending: number[] = [];
  private flashes: Flash[] = [];
  /** Wie viele Blitze bisher aufgeleuchtet sind. */
  spawned = 0;

  constructor(private rand: () => number = Math.random) {}

  /** Plant Blitze für die Ereignisse eines Ticks; `fill` ist die Besetzung der Halle (0..1). */
  trigger(events: MatchEvent[], fill: number): void {
    if (fill <= 0) return;
    for (const e of events) {
      const [n, spread] = flashesFor(e);
      if (n === 0) continue;
      const count = Math.max(1, Math.round(n * Math.min(1, fill)));
      for (let i = 0; i < count; i++) this.pending.push(i === 0 ? 0 : this.rand() * spread);
    }
  }

  /**
   * Einen Tick weiter: `dt` lässt die Blitze verglühen (in der Zeitlupe ein Bruchteil),
   * `spawnDt` lässt geplante Blitze näher rücken (das Gewitter bleibt in Echtzeit).
   */
  step(dt = 1, spawnDt = dt): void {
    for (const f of this.flashes) f.life -= dt;
    this.flashes = this.flashes.filter((f) => f.life > 1e-6);
    const still: number[] = [];
    for (const d of this.pending) {
      const left = d - spawnDt;
      if (left > 0) {
        still.push(left);
        continue;
      }
      this.flashes.push({
        x: FLASH_X[0] + this.rand() * (FLASH_X[1] - FLASH_X[0]),
        y: FLASH_Y[0] + this.rand() * (FLASH_Y[1] - FLASH_Y[0]),
        life: FLASH_LIFE,
        max: FLASH_LIFE,
      });
      this.spawned++;
    }
    this.pending = still;
  }

  /** Gerade leuchtende Blitze. */
  get live(): number {
    return this.flashes.length;
  }

  /** Wie sehr die Halle gerade aufgehellt ist (0..0.18). */
  get glow(): number {
    let g = 0;
    for (const f of this.flashes) g += 0.05 * (f.life / f.max);
    return Math.min(0.18, g);
  }

  all(): Flash[] {
    return this.flashes.map((f) => ({ ...f }));
  }

  /** Die Blitze selbst: heller Stern mit Strahlen und weichem Hof. */
  draw(ctx: CanvasRenderingContext2D): void {
    for (const f of this.flashes) {
      const k = f.life / f.max;
      const r = 26 * (0.6 + 0.4 * k);
      const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
      g.addColorStop(0, `rgba(255, 255, 255, ${(0.9 * k).toFixed(3)})`);
      g.addColorStop(0.25, `rgba(235, 245, 255, ${(0.45 * k).toFixed(3)})`);
      g.addColorStop(1, 'rgba(235, 245, 255, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(f.x - r, f.y - r, r * 2, r * 2);
      ctx.strokeStyle = `rgba(255, 255, 255, ${(0.8 * k).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const ray = 16 * k + 4;
      ctx.moveTo(f.x - ray, f.y);
      ctx.lineTo(f.x + ray, f.y);
      ctx.moveTo(f.x, f.y - ray * 0.7);
      ctx.lineTo(f.x, f.y + ray * 0.7);
      ctx.stroke();
    }
  }

  /** Kurzes Aufhellen des ganzen Bildes (im Bildschirm-Raum, über der Welt). */
  drawGlow(ctx: CanvasRenderingContext2D, w = 1280, h = 720): void {
    const g = this.glow;
    if (g <= 0) return;
    ctx.fillStyle = `rgba(255, 250, 240, ${g.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  }
}

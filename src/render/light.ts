import { FLOOR_Y } from './arena';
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

/** Dunstschwaden und Staub, nur im Licht der Lampen (ein Beschnitt für beide Kegel). */
export function drawHaze(ctx: CanvasRenderingContext2D, t: number): void {
  ctx.save();
  ctx.beginPath();
  for (const lx of LAMPS) {
    ctx.moveTo(lx - 20, LAMP_Y);
    ctx.lineTo(lx + 20, LAMP_Y);
    ctx.lineTo(lx + 330, FLOOR_Y + 40);
    ctx.lineTo(lx - 330, FLOOR_Y + 40);
    ctx.closePath();
  }
  ctx.clip();
  // Schwaden: treiben in 20 bis 40 Sekunden hin und her
  LAMPS.forEach((lx, li) => {
    for (let k = 0; k < 3; k++) {
      const period = (1200 + 600 * k + 300 * li) / (2 * Math.PI);
      const cx = lx + Math.sin(t / period + k * 2.1) * (60 + 40 * k);
      const cy = 190 + 120 * k + Math.sin(t / (period * 1.7) + li) * 25;
      const r = 110 + 30 * k;
      const a = 0.05 + 0.04 * (0.5 + 0.5 * Math.sin(t / (period * 0.8) + k + li));
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, `rgba(205, 190, 170, ${a.toFixed(3)})`);
      g.addColorStop(1, 'rgba(205, 190, 170, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
  });
  // Staub in drei Helligkeitsstufen
  const all = motes(t);
  for (const [lo, hi, alpha] of [[0.05, 0.35, 0.3], [0.35, 0.65, 0.55], [0.65, 2, 0.85]] as const) {
    ctx.fillStyle = `rgba(255, 236, 200, ${alpha})`;
    ctx.beginPath();
    for (const m of all) if (m.a >= lo && m.a < hi) ctx.rect(m.x - 1, m.y - 1, 2, 2);
    ctx.fill();
  }
  ctx.restore();
}

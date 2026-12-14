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

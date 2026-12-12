import { STYLES } from '../../sim/styles';
import { POSES } from '../poses';
import { lerpPose } from '../skeleton';
import {
  VIEW_H, VIEW_W, WALL_BOTTOM, box, contactShadow, cyc, disc, ellipse, extra, figure, floorLayer, glow, label, lightPool, line, osc,
  planks, poly, seeded, shadow, speckle, vgrad, vignette, wallLayer,
} from './common';
import { shade } from '../color';

const TORI = extra({ ...STYLES.judo.outfit }, 0.62);
const UKE = extra({ ...STYLES.judo.outfit, topColor: '#eceff1', bottomColor: '#263238', skin: '#d9a77f', hair: '#2b2b2b' }, 0.6);
const MAPLE = (() => {
  const r = seeded(5);
  return Array.from({ length: 26 }, () => ({ x: r() * 150, y: r() * 70, r: 6 + r() * 7, c: r() }));
})();

/** Uchikomi: eindrehen, kurz laden, zurück. 0..1 */
function entry(c: number): number {
  if (c < 0.22) return c / 0.22;
  if (c < 0.38) return 1;
  if (c < 0.58) return 1 - (c - 0.38) / 0.2;
  return 0;
}

function garden(ctx: CanvasRenderingContext2D, x: number, w: number, t: number): void {
  vgrad(ctx, x, 160, w, 380, [[0, '#a9c9a0'], [0.55, '#6f9a5e'], [1, '#4b6e3f']]);
  ellipse(ctx, x + w * 0.5, 470, w * 0.6, 40, '#3f5f34');
  // Steinlaterne
  box(ctx, x + 40, 450, 16, 60, '#8d8d86');
  poly(ctx, [[x + 24, 452], [x + 72, 452], [x + 62, 436], [x + 34, 436]], '#77776f');
  box(ctx, x + 36, 418, 24, 20, '#9a9a92');
  glow(ctx, x + 48, 428, 26, '255, 220, 150', 0.4 + 0.1 * osc(t, 50));
  // Ahornzweig von oben rechts
  ctx.strokeStyle = '#3e2a1e';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x + w, 190);
  ctx.quadraticCurveTo(x + w - 80, 200, x + w - 170, 250);
  ctx.stroke();
  const sway = osc(t, 260) * 3;
  for (const m of MAPLE) {
    const col = m.c < 0.5 ? '#c62828' : m.c < 0.8 ? '#e64a19' : '#f9a825';
    disc(ctx, x + w - 170 + m.x + sway * (1 - m.x / 150), 200 + m.y + sway * 0.3, m.r, col);
  }
  // Ein Blatt fällt
  const c = cyc(t, 360);
  const lx = x + w - 120 + Math.sin(c * 9) * 26 - c * 60;
  const ly = 260 + c * 220;
  ctx.save();
  ctx.translate(lx, ly);
  ctx.rotate(Math.sin(c * 11) * 0.9);
  ellipse(ctx, 0, 0, 7, 4, '#d84315');
  ctx.restore();
}

/** Shoji-Wand, Balken, Tafel und Schrein – ändert sich nie (der offene Teil bleibt durchsichtig). */
function judoShoji(ctx: CanvasRenderingContext2D): void {
  const open0 = 840;
  const open1 = 1080;
  for (let x = 40; x < 1240; x += 120) {
    if (x >= open0 && x < open1) continue;
    box(ctx, x, 160, 120, 380, '#efe6cf');
    // Reispapier: Fasern und Licht von hinten
    speckle(ctx, x, 160, 120, 380, x + 7, 90, 0.05);
    const r = seeded(x);
    for (let f = 0; f < 10; f++) {
      const fx = x + r() * 120;
      const fy = 160 + r() * 380;
      line(ctx, fx, fy, fx + 6 + r() * 10, fy + (r() - 0.5) * 4, 0.6, 'rgba(160,140,100,0.25)');
    }
    glow(ctx, x + 60, 340, 150, '255, 230, 180', 0.12);
    for (let i = 1; i < 3; i++) box(ctx, x + i * 40 - 1, 160, 3, 380, '#6d4c33');
    for (let y = 160 + 54; y < 540; y += 54) box(ctx, x, y - 1, 120, 3, '#6d4c33');
    box(ctx, x, 160, 4, 380, '#4e3424');
  }
  // Zur Seite geschobene Paneele
  box(ctx, open1, 160, 14, 380, '#4e3424');
  box(ctx, open0 - 14, 160, 14, 380, '#4e3424');

  // Ranma-Balken mit Holztafel
  vgrad(ctx, 0, 60, VIEW_W, 100, [[0, '#4a3222'], [1, '#3b281b']]);
  box(ctx, 0, 150, VIEW_W, 14, '#5d4030');
  box(ctx, 0, 60, VIEW_W, 10, '#5d4030');
  for (const px of [40, 400, 760, 1240]) box(ctx, px - 10, 60, 20, 500, '#5a3c28');
  box(ctx, 470, 78, 340, 64, '#2c1d12');
  box(ctx, 476, 84, 328, 52, '#6a4a32');
  label(ctx, 'DOJO MORI', 640, 124, 36, '#e8e0d0', { font: 'Georgia, "Times New Roman", serif' });

  // Kamidana (kleiner Schrein) oben links
  box(ctx, 110, 196, 170, 10, '#8a6a4a');
  poly(ctx, [[150, 170], [240, 170], [252, 182], [138, 182]], '#5d4030');
  box(ctx, 160, 182, 70, 14, '#c9a979');
  box(ctx, 190, 184, 10, 12, '#3a2a1c');
  line(ctx, 120, 166, 270, 166, 2, '#e8e0d0');
  for (const zx of [150, 195, 240]) poly(ctx, [[zx, 166], [zx + 6, 166], [zx + 3, 178]], '#f5f5f5');
  disc(ctx, 135, 190, 6, '#2e7d32');
  disc(ctx, 255, 190, 6, '#2e7d32');
}

/** Tatami in Perspektive: Matten mit Farbschwankung, gewebter Oberfläche und dunklen Stoffkanten. */
function tatami(ctx: CanvasRenderingContext2D): void {
  const r = seeded(83);
  const y0 = WALL_BOTTOM + 6;
  const xAt = (xb: number, y: number) => 640 + (xb - 640) * (1 + ((y - y0) / (VIEW_H - y0)) * 0.5);
  box(ctx, 0, WALL_BOTTOM, VIEW_W, 6, '#4e3424');
  const rows = [y0, 596, 648, VIEW_H];
  for (let ri = 0; ri < rows.length - 1; ri++) {
    const ya = rows[ri];
    const yb = rows[ri + 1];
    for (let xb = -400 + (ri % 2) * 80; xb < 1700; xb += 160) {
      const base = r() < 0.5 ? '#a69f72' : '#9d9668';
      const c = shade(base, 0.92 + r() * 0.14 - (ri === 0 ? 0.06 : 0));
      poly(ctx, [[xAt(xb, ya), ya], [xAt(xb + 160, ya), ya], [xAt(xb + 160, yb), yb], [xAt(xb, yb), yb]], c);
      // Gewebe: feine Querlinien
      for (let y = ya + 3; y < yb; y += 4) line(ctx, xAt(xb, y) + 2, y, xAt(xb + 160, y) - 2, y, 1, 'rgba(70,60,30,0.12)', 'butt');
      // Stoffkanten (Heri) an den Längsseiten
      line(ctx, xAt(xb, ya), ya, xAt(xb, yb), yb, 3, '#2b2a22', 'butt');
    }
    line(ctx, 0, yb, VIEW_W, yb, 2, 'rgba(60,50,30,0.5)', 'butt');
  }
  speckle(ctx, 0, WALL_BOTTOM, VIEW_W, VIEW_H - WALL_BOTTOM, 84, 500, 0.04);
  vgrad(ctx, 0, WALL_BOTTOM, VIEW_W, VIEW_H - WALL_BOTTOM, [[0, 'rgba(0,0,0,0.1)'], [1, 'rgba(0,0,0,0.35)']]);
}

/** Dojo Mori: Tatami, Holzbalken, Shoji-Wände mit Blick in den Garten, Kamidana, Andon-Licht, Uchikomi-Paar. */
export function drawJudoGym(ctx: CanvasRenderingContext2D, t: number): void {
  wallLayer(ctx, 'gym-judo-back', (c) => {
    planks(c, 0, 0, VIEW_W, WALL_BOTTOM, { seed: 81, base: '#3a291c', plank: 34, vertical: true, vary: 0.1 });
    vgrad(c, 0, 0, VIEW_W, WALL_BOTTOM, [[0, 'rgba(20,12,8,0.5)'], [1, 'rgba(20,12,8,0)']]);
  });

  // Shoji-Wand: Garten hinter dem offenen Teil, sonst Papier mit Holzgitter
  const open0 = 840;
  const open1 = 1080;
  garden(ctx, open0, open1 - open0, t);
  wallLayer(ctx, 'gym-judo-shoji', judoShoji);

  // Tatami
  floorLayer(ctx, 'gym-judo-floor', tatami);

  // Andon-Laterne rechts, flackert leicht
  const fl = 0.85 + 0.15 * osc(t, 37) * osc(t, 13);
  glow(ctx, 1190, 470, 160, '255, 200, 120', 0.35 * fl);
  lightPool(ctx, 1150, 600, 220, 40, '255, 200, 120', 0.22 * fl);
  lightPool(ctx, 960, 590, 140, 30, '255, 250, 220', 0.14);
  contactShadow(ctx, 1190, 560, 34, 5, 0.5);
  box(ctx, 1170, 520, 40, 40, '#3e2a1e');
  box(ctx, 1166, 430, 48, 92, `rgba(255, 228, 170, ${0.7 + 0.25 * fl})`);
  for (const y of [452, 476, 500]) box(ctx, 1166, y, 48, 2, '#5d4030');
  ctx.strokeStyle = '#3e2a1e';
  ctx.lineWidth = 4;
  ctx.strokeRect(1166, 430, 48, 92);

  // Uchikomi-Paar
  const k = entry(cyc(t, 110));
  const tx = 250;
  const ux = tx + 84;
  shadow(ctx, ux, 556, 30);
  figure(ctx, lerpPose(POSES.clinch, POSES.bodyLock, k * 0.45), ux, 556, -1, UKE, 0.72);
  shadow(ctx, tx + k * 12, 556, 32);
  figure(ctx, lerpPose(POSES.clinch, POSES.hipThrow, k), tx + k * 12, 556, 1, TORI, 0.72);

  vignette(ctx, 0.5);
}

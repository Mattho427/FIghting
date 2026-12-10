import { STYLES } from '../../sim/styles';
import { POSES } from '../poses';
import { lerpPose } from '../skeleton';
import {
  VIEW_H, VIEW_W, WALL_BOTTOM, box, cyc, disc, ellipse, extra, figure, glow, label, line, osc, poly, seeded, shadow, vgrad, vignette,
} from './common';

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

/** Dojo Mori: Tatami, Holzbalken, Shoji-Wände mit Blick in den Garten, Kamidana, Andon-Licht, Uchikomi-Paar. */
export function drawJudoGym(ctx: CanvasRenderingContext2D, t: number): void {
  vgrad(ctx, 0, 0, VIEW_W, WALL_BOTTOM, [[0, '#2a1d14'], [1, '#3a291c']]);

  // Shoji-Wand: Garten hinter dem offenen Teil, sonst Papier mit Holzgitter
  const open0 = 840;
  const open1 = 1080;
  garden(ctx, open0, open1 - open0, t);
  for (let x = 40; x < 1240; x += 120) {
    if (x >= open0 && x < open1) continue;
    box(ctx, x, 160, 120, 380, '#efe6cf');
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

  // Tatami
  vgrad(ctx, 0, WALL_BOTTOM, VIEW_W, VIEW_H - WALL_BOTTOM, [[0, '#a69f72'], [1, '#7f7a52']]);
  box(ctx, 0, WALL_BOTTOM, VIEW_W, 6, '#4e3424');
  ctx.strokeStyle = 'rgba(60,50,30,0.45)';
  ctx.lineWidth = 2;
  for (let x = -400; x < 1700; x += 160) {
    const x1 = 640 + (x - 640) * 1.5;
    ctx.beginPath();
    ctx.moveTo(x, WALL_BOTTOM + 6);
    ctx.lineTo(x1, VIEW_H);
    ctx.stroke();
  }
  for (const y of [596, 648]) line(ctx, 0, y, VIEW_W, y, 2, 'rgba(60,50,30,0.45)');
  for (let y = WALL_BOTTOM + 12; y < VIEW_H; y += 6) box(ctx, 0, y, VIEW_W, 1, 'rgba(255,255,230,0.05)');

  // Andon-Laterne rechts, flackert leicht
  const fl = 0.85 + 0.15 * osc(t, 37) * osc(t, 13);
  glow(ctx, 1190, 470, 160, '255, 200, 120', 0.35 * fl);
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

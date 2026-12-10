import { STYLES } from '../../sim/styles';
import { STANCES, STRIKES } from '../poses';
import { P, grounded, solvePose, withAngles } from '../skeleton';
import {
  VIEW_H, VIEW_W, WALL_BOTTOM, box, cyc, disc, ellipse, extra, figure, glow, label, line, mat, osc, poly, seeded, shadow,
  sinceImpact, strikePose, vgrad, vignette, wobble,
} from './common';

const KNEER = extra({ ...STYLES.muaythai.outfit, topColor: '#ef6c00', bottomColor: '#b71c1c' }, 0.62);
const SKIPPER = extra({ ...STYLES.muaythai.outfit, top: 'compression', topColor: '#1b5e20', bottomColor: '#fbc02d', skin: '#a8683f' }, 0.6);
const SKIP = grounded(P(0, -100, -90, -86, 74, 18, 80, 22, 86, 94, 94, 86));
const LEAVES = (() => {
  const r = seeded(9);
  return Array.from({ length: 7 }, (_, i) => ({ a: -2.9 + i * 0.48 + r() * 0.2, len: 70 + r() * 30, ph: r() * 6 }));
})();

function palm(ctx: CanvasRenderingContext2D, x: number, base: number, h: number, t: number, ph: number): void {
  const sway = osc(t, 300, ph) * 10;
  const tx = x + 30 + sway;
  const ty = base - h;
  ctx.strokeStyle = '#4e3b2a';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, base);
  ctx.quadraticCurveTo(x + 4, base - h * 0.55, tx, ty);
  ctx.stroke();
  for (const l of LEAVES) {
    const a = l.a + osc(t, 170, l.ph + ph) * 0.07;
    const ex = tx + Math.cos(a) * l.len;
    const ey = ty + Math.sin(a) * l.len * 0.6 + l.len * 0.25;
    ctx.strokeStyle = '#2e5e2a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo((tx + ex) / 2, ty - 18, ex, ey);
    ctx.stroke();
  }
  disc(ctx, tx, ty + 4, 6, '#5d4b2a');
}

function ceilingFan(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, speed: number): void {
  line(ctx, x, 40, x, y, 3, '#3e2f22');
  const a0 = (t / 60) * Math.PI * 2 * speed;
  for (let k = 0; k < 4; k++) {
    const a = a0 + (k * Math.PI) / 2;
    const dx = Math.cos(a) * 68;
    const dy = Math.sin(a) * 6;
    ctx.strokeStyle = Math.sin(a) > 0 ? '#5d4630' : '#3f2f20';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y + dy);
    ctx.stroke();
  }
  ellipse(ctx, x, y, 12, 6, '#2b2118');
}

function tire(ctx: CanvasRenderingContext2D, x: number, y: number, w: number): void {
  ellipse(ctx, x, y, w, 15, '#151515');
  ellipse(ctx, x, y - 3, w - 2, 12, '#262626');
  ellipse(ctx, x, y - 5, w * 0.55, 6, '#0b0b0b');
}

function thaiBag(ctx: CanvasRenderingContext2D, x: number, angle: number): void {
  ctx.save();
  ctx.translate(x, 140);
  ctx.rotate(angle);
  line(ctx, 0, 0, 0, 220, 3, '#3a3a3a');
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.roundRect(-24, 220, 48, 200, 14);
  ctx.fill();
  ctx.fillStyle = '#c62828';
  ctx.beginPath();
  ctx.roundRect(-21, 222, 42, 196, 12);
  ctx.fill();
  for (let i = 0; i < 3; i++) poly(ctx, [[0, 270 + i * 26], [10, 282 + i * 26], [0, 294 + i * 26], [-10, 282 + i * 26]], '#ffd54f');
  box(ctx, -21, 380, 42, 6, '#ffd54f');
  box(ctx, -14, 232, 4, 176, 'rgba(255,255,255,0.12)');
  ctx.restore();
}

/** Tiger-Camp: offene Holzhalle mit Wellblechdach, Palmen draußen, Deckenventilatoren, Reifen und Seilspringer. */
export function drawMuayThaiGym(ctx: CanvasRenderingContext2D, t: number): void {
  // Himmel und Dschungel hinter der offenen Halle
  vgrad(ctx, 0, 0, VIEW_W, WALL_BOTTOM, [[0, '#f8a65a'], [0.45, '#f7c98a'], [1, '#e9d6a8']]);
  disc(ctx, 980, 250, 46, 'rgba(255, 240, 200, 0.9)');
  glow(ctx, 980, 250, 200, '255, 220, 150', 0.45);
  ctx.fillStyle = '#5b7a3c';
  ctx.beginPath();
  ctx.moveTo(0, 380);
  for (let x = 0; x <= VIEW_W; x += 40) ctx.lineTo(x, 360 + Math.sin(x / 90) * 18 + Math.sin(x / 33) * 6);
  ctx.lineTo(VIEW_W, WALL_BOTTOM);
  ctx.lineTo(0, WALL_BOTTOM);
  ctx.fill();
  vgrad(ctx, 0, 380, VIEW_W, 180, [[0, 'rgba(40,70,30,0)'], [1, 'rgba(40,60,25,0.6)']]);
  palm(ctx, 120, 470, 260, t, 0);
  palm(ctx, 690, 470, 220, t, 1.7);
  palm(ctx, 1180, 470, 280, t, 3.1);

  // Halbhohe Holzwand und Pfosten
  vgrad(ctx, 0, 440, VIEW_W, WALL_BOTTOM - 440, [[0, '#7a5232'], [1, '#5a3a22']]);
  for (let x = 0; x < VIEW_W; x += 28) box(ctx, x, 440, 2, WALL_BOTTOM - 440, 'rgba(0,0,0,0.2)');
  box(ctx, 0, 436, VIEW_W, 8, '#8d6340');
  for (const px of [0, 300, 640, 980, 1272]) {
    box(ctx, px - 8, 60, 16, WALL_BOTTOM - 60, '#5d3e24');
    box(ctx, px - 8, 60, 4, WALL_BOTTOM - 60, 'rgba(255,255,255,0.1)');
  }

  // Wellblechdach mit Sparren
  box(ctx, 0, 0, VIEW_W, 64, '#7d8a8f');
  for (let x = 0; x < VIEW_W; x += 16) box(ctx, x, 0, 6, 64, 'rgba(0,0,0,0.18)');
  vgrad(ctx, 0, 40, VIEW_W, 24, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.35)']]);
  box(ctx, 0, 60, VIEW_W, 14, '#4a321e');
  for (let x = 40; x < VIEW_W; x += 160) line(ctx, x, 74, x + 80, 110, 6, '#4a321e', 'butt');

  // Banner mit Tigerstreifen
  ctx.save();
  ctx.translate(640, 112);
  ctx.rotate(osc(t, 420) * 0.01);
  box(ctx, -200, 0, 400, 78, '#ef6c00');
  for (let i = 0; i < 9; i++) {
    const x = -190 + i * 46;
    poly(ctx, [[x, 0], [x + 14, 0], [x + 24, 26], [x + 8, 36]], '#1a1a1a');
    poly(ctx, [[x + 6, 78], [x + 20, 78], [x + 28, 56], [x + 14, 50]], '#1a1a1a');
  }
  box(ctx, -150, 18, 300, 42, 'rgba(26,26,26,0.85)');
  label(ctx, 'TIGER-CAMP', 0, 52, 34, '#ff7043');
  ctx.restore();

  // Deckenventilatoren
  ceilingFan(ctx, 300, 106, t, 0.9);
  ceilingFan(ctx, 980, 106, t, 1.1);

  // Sonnenstrahlen durch die offene Seite
  ctx.save();
  ctx.globalAlpha = 0.12 + 0.03 * osc(t, 500);
  for (const [x0, x1] of [[860, 560], [960, 700], [1060, 840]]) poly(ctx, [[x0, 120], [x0 + 50, 120], [x1 + 90, 640], [x1, 640]], '#fff3d0');
  ctx.restore();

  // Boden: Holzdielen und blaue Matte
  vgrad(ctx, 0, WALL_BOTTOM, VIEW_W, VIEW_H - WALL_BOTTOM, [[0, '#6d4a2c'], [1, '#3e2a18']]);
  for (let y = WALL_BOTTOM + 10; y < VIEW_H; y += 14) box(ctx, 0, y, VIEW_W, 1, 'rgba(0,0,0,0.2)');
  mat(ctx, '#1e4f8f', 'rgba(255,255,255,0.15)');

  // Reifenstapel links
  for (let i = 0; i < 4; i++) tire(ctx, 70, 552 - i * 20, 46);
  tire(ctx, 160, 552, 42);

  // Kniestöße an der langen Thai-Tasche
  const period = 64;
  const knee = STRIKES.knee;
  const swing = -wobble(sinceImpact(t, period, knee), 24, 80, 0.05) + osc(t, 260) * 0.006;
  thaiBag(ctx, 1090, swing);
  shadow(ctx, 1046, 556, 32);
  figure(ctx, strikePose(STANCES.muaythai, knee, cyc(t, period, 20)), 1046, 556, 1, KNEER, 0.74);

  // Seilspringer: hüpft, das Seil kreist um ihn
  const c = cyc(t, 34);
  const hop = Math.sin(Math.PI * c) ** 2 * 10;
  const bounce = withAngles(SKIP, { thighN: 80 - hop * 0.6, shinN: 100 + hop * 0.6, thighF: 86 - hop * 0.6, shinF: 94 + hop * 0.6 });
  const sx = 250;
  const sy = 556 - hop;
  const sc = 0.72;
  const j = solvePose(bounce, 0, 0, 1);
  const hx = sx + ((j.handN.x + j.handF.x) / 2) * sc;
  const hy = sy + ((j.handN.y + j.handF.y) / 2) * sc;
  const th = c * Math.PI * 2 - Math.PI / 2;
  const fx = hx - 22 + Math.cos(th) * 52;
  const fy = hy + 20 + Math.sin(th) * (Math.sin(th) > 0 ? 112 : 92);
  const behind = Math.cos(th) < 0;
  const rope = () => {
    ctx.strokeStyle = '#f5f0e6';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.quadraticCurveTo((hx + fx) / 2 + Math.sin(th) * 22, (hy + fy) / 2 - Math.cos(th) * 22, fx, fy);
    ctx.stroke();
  };
  shadow(ctx, sx, 556, 26 - hop);
  if (behind) rope();
  figure(ctx, bounce, sx, sy, 1, SKIPPER, sc);
  if (!behind) rope();

  vignette(ctx, 0.45);
}

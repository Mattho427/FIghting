import { STYLES } from '../../sim/styles';
import { shade } from '../color';
import { STANCES, STRIKES } from '../poses';
import {
  VIEW_H, VIEW_W, WALL_BOTTOM, box, bricks, concrete, cone, contactShadow, cyc, disc, ellipse, extra, figure, floorLayer, glow,
  label, lightPool, line, osc, poly, seeded, shadow, sinceImpact, speckle, strikePose, texturedMat, vgrad, vignette, wallLayer, wobble,
} from './common';

const BOXER = extra({ ...STYLES.boxing.outfit, topColor: '#5d4037', bottomColor: '#263238', accent: '#ffca28' }, 0.6);
const DUST = (() => {
  const r = seeded(77);
  return Array.from({ length: 18 }, () => ({ x: r() * 240 - 120, y: r() * 380, s: 0.6 + r() * 1.4, p: r() * 1000 }));
})();

function bag(ctx: CanvasRenderingContext2D, x: number, top: number, len: number, angle: number, color: string): void {
  ctx.save();
  ctx.translate(x, 0);
  ctx.rotate(angle);
  // Kette
  ctx.strokeStyle = '#4a4a4a';
  ctx.lineWidth = 3;
  ctx.setLineDash([5, 3]);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, top);
  ctx.stroke();
  ctx.setLineDash([]);
  line(ctx, -14, top + 4, 0, top - 14, 2, '#555');
  line(ctx, 14, top + 4, 0, top - 14, 2, '#555');
  // Sack
  ctx.fillStyle = '#1a0d0a';
  ctx.beginPath();
  ctx.roundRect(-29, top, 58, len, 18);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-26, top + 2, 52, len - 4, 16);
  ctx.fill();
  // Klebeband und Glanz
  box(ctx, -26, top + len * 0.32, 52, 9, 'rgba(210,200,170,0.55)');
  box(ctx, -26, top + len * 0.7, 52, 7, 'rgba(210,200,170,0.4)');
  box(ctx, -18, top + 10, 6, len - 24, 'rgba(255,255,255,0.08)');
  ctx.restore();
}

/** Gewölbe, Ziegel, Pfeiler und Plakate – ändert sich nie. */
function boxingWall(ctx: CanvasRenderingContext2D): void {
  // Backsteinwand: alte Ziegel, oben verrußt, unten feucht
  bricks(ctx, 0, 0, VIEW_W, WALL_BOTTOM, { seed: 41, base: '#4a2c20', mortar: '#1c120d', bw: 44, bh: 20, vary: 0.18 });
  vgrad(ctx, 0, 0, VIEW_W, WALL_BOTTOM, [[0, 'rgba(10,6,5,0.85)'], [0.5, 'rgba(25,16,12,0.45)'], [1, 'rgba(18,12,9,0.6)']]);
  vgrad(ctx, 0, WALL_BOTTOM - 90, VIEW_W, 90, [[0, 'rgba(30,40,40,0)'], [1, 'rgba(30,40,40,0.35)']]);
  const r = seeded(43);
  for (let i = 0; i < 6; i++) {
    const x = r() * VIEW_W;
    vgrad(ctx, x, 150, 18 + r() * 30, 300 + r() * 100, [[0, 'rgba(0,0,0,0.22)'], [1, 'rgba(0,0,0,0)']]);
  }
  // Gewölbe: drei Bögen, darüber Dunkel
  for (const cx of [213, 640, 1067]) {
    ctx.fillStyle = '#0b0706';
    ctx.beginPath();
    ctx.moveTo(cx - 213, 0);
    ctx.lineTo(cx + 213, 0);
    ctx.lineTo(cx + 213, 150);
    ctx.arc(cx, 150, 213, 0, Math.PI, true);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#3b2a20';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, 150, 207, Math.PI, 0);
    ctx.stroke();
  }
  // Pfeiler
  for (const px of [426, 853]) {
    bricks(ctx, px - 30, 0, 60, WALL_BOTTOM, { seed: px, base: '#3a2419', mortar: '#140d0a', bw: 30, bh: 20, vary: 0.15 });
    vgrad(ctx, px - 30, 0, 60, WALL_BOTTOM, [[0, 'rgba(8,5,4,0.85)'], [1, 'rgba(20,13,10,0.35)']]);
    box(ctx, px - 30, 0, 6, WALL_BOTTOM, 'rgba(255,255,255,0.05)');
    box(ctx, px + 22, 0, 8, WALL_BOTTOM, 'rgba(0,0,0,0.35)');
  }
  // Verblasste Plakate
  const poster = (x: number, y: number, rot: number, head: string, sub: string, col: string) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    box(ctx, -48, -70, 96, 140, '#b9a88a');
    box(ctx, -42, -62, 84, 34, col);
    label(ctx, head, 0, -38, 20, '#f3e6c8');
    label(ctx, sub, 0, -4, 12, '#3a2c20', { font: 'Georgia, serif' });
    label(ctx, '1987', 0, 22, 22, '#5b4632');
    box(ctx, -48, 40, 96, 30, 'rgba(60,40,20,0.25)');
    speckle(ctx, -48, -70, 96, 140, x, 70, 0.1);
    box(ctx, -48, -70, 96, 140, 'rgba(30,18,10,0.45)');
    // Eselsohr und Reißzwecken
    poly(ctx, [[48, 70], [30, 70], [48, 52]], '#7d6c52');
    disc(ctx, -42, -64, 2, '#9e9e9e');
    disc(ctx, 42, -64, 2, '#9e9e9e');
    ctx.restore();
  };
  poster(426, 300, -0.04, 'KAMPF', 'Kowalski/Brenner', '#8e2b20');
  poster(853, 280, 0.05, 'BOXEN', 'Großer Abend', '#284a6b');
  poster(250, 250, 0.02, 'K.O.!', 'Hafenhalle', '#7a5a14');
}

/** Kalles Boxkeller: Gewölbekeller, alter Ring mit durchhängenden Seilen, Sandsäcke an Ketten, Plakate, nackte Glühbirne. */
export function drawBoxingGym(ctx: CanvasRenderingContext2D, t: number): void {
  wallLayer(ctx, 'gym-boxing-wall', boxingWall);

  // Alter Ring hinten rechts
  box(ctx, 930, 470, 320, 34, '#2a2522');
  box(ctx, 930, 470, 320, 6, '#4b3f37');
  for (const px of [940, 1240]) {
    box(ctx, px - 6, 360, 12, 112, '#6b6b6b');
    box(ctx, px - 8, 360, 16, 10, '#8c1d18');
  }
  for (const [i, y] of [380, 408, 436].entries()) {
    const sag = 16 + i * 3 + osc(t, 400, i) * 1.5;
    ctx.strokeStyle = ['#b71c1c', '#eeeeee', '#1565c0'][i];
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(940, y);
    ctx.quadraticCurveTo(1090, y + sag, 1240, y);
    ctx.stroke();
  }

  // Schild (handgemalt, an zwei Drähten)
  line(ctx, 960, 0, 975, 110, 1.5, '#333');
  line(ctx, 1200, 0, 1185, 110, 1.5, '#333');
  ctx.save();
  ctx.translate(1080, 132);
  ctx.rotate(-0.025 + osc(t, 500) * 0.006);
  box(ctx, -150, -26, 300, 52, '#3e2a1a');
  box(ctx, -144, -20, 288, 40, '#5a3d24');
  label(ctx, 'KALLES BOXKELLER', 0, 11, 30, '#ffb300', { alpha: 0.9 });
  ctx.restore();

  // Glühbirne: schwingt leicht, Lichtkegel
  const sw = osc(t, 260) * 0.05;
  const bx = 640 + Math.sin(sw) * 150;
  const by = Math.cos(sw) * 150;
  line(ctx, 640, 0, bx, by, 2, '#1a1a1a');
  const flick = 0.92 + 0.08 * osc(t, 7) * (osc(t, 333) > 0.95 ? 1 : 0.2);
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(-sw * 0.6);
  cone(ctx, 0, 10, 10, 330, WALL_BOTTOM + 140, '255, 214, 150', 0.2 * flick);
  ctx.restore();
  glow(ctx, bx, by + 10, 90, '255, 220, 160', 0.35 * flick);
  box(ctx, bx - 5, by - 6, 10, 8, '#3a3a3a');
  disc(ctx, bx, by + 8, 8, `rgba(255, 236, 190, ${flick})`);
  // Staub im Licht
  for (const d of DUST) {
    const yy = (d.y + t * 0.15 * d.s + d.p) % 420;
    const xx = bx + d.x * (0.2 + yy / 420) + osc(t + d.p, 300) * 6;
    disc(ctx, xx, by + 20 + yy, d.s, 'rgba(255, 230, 190, 0.35)');
  }

  // Boden: Beton, Flecken, Pfütze unter dem Leck
  floorLayer(ctx, 'gym-boxing-floor', (c) => {
    concrete(c, 0, WALL_BOTTOM, VIEW_W, VIEW_H - WALL_BOTTOM, { seed: 45, base: '#26211e' });
    vgrad(c, 0, WALL_BOTTOM, VIEW_W, VIEW_H - WALL_BOTTOM, [[0, 'rgba(0,0,0,0.05)'], [1, 'rgba(0,0,0,0.6)']]);
    line(c, 0, WALL_BOTTOM, VIEW_W, WALL_BOTTOM, 4, '#3a2c22');
    texturedMat(c, '#2b3036', 'rgba(255,255,255,0.08)', 47);
    ellipse(c, 1010, 592, 46, 7, 'rgba(120,140,160,0.18)');
    ellipse(c, 1004, 590, 18, 2, 'rgba(255,240,210,0.15)');
  });
  // Licht der Birne auf Boden und Matte, Schatten unter Ring und Hocker
  lightPool(ctx, bx, 610, 300, 55, '255, 214, 150', 0.2 * flick);
  contactShadow(ctx, 1090, 506, 170, 12, 0.5);
  contactShadow(ctx, 1170, 558, 60, 7, 0.45);
  // Tropfen aus der Decke
  const dp = cyc(t, 240, 40);
  if (dp < 0.6) {
    const yy = 70 + (dp / 0.6) ** 2 * 520;
    ellipse(ctx, 1010, yy, 2.2, 4, 'rgba(170,200,230,0.7)');
  } else {
    const k = (dp - 0.6) / 0.4;
    ctx.strokeStyle = `rgba(170,200,230,${0.5 * (1 - k)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(1010, 592, 6 + k * 30, 1 + k * 4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Sandsäcke an Ketten; vorne arbeitet ein Boxer am linken Sack
  const period = 44;
  const strike = Math.floor(t / period) % 2 === 0 ? STRIKES.jab : STRIKES.cross;
  const swing = -wobble(sinceImpact(t, period, strike), 22, 64, 0.05);
  contactShadow(ctx, 358 + Math.sin(swing) * 480, 600, 44, 7, 0.35);
  contactShadow(ctx, 130, 600, 40, 6, 0.3);
  bag(ctx, 358, 330, 150, swing + osc(t, 210) * 0.008, '#7b1f1a');
  bag(ctx, 130, 300, 160, osc(t, 190, 1) * 0.03, '#3e2723');
  const pose = strikePose(STANCES.boxing, strike, cyc(t, period));
  shadow(ctx, 262, 556, 34);
  figure(ctx, pose, 262, 556, 1, BOXER);

  // Hocker mit Handtuch und Eimer in der Ecke
  box(ctx, 1120, 500, 52, 8, '#5d4037');
  line(ctx, 1126, 508, 1122, 556, 4, '#4e342e');
  line(ctx, 1166, 508, 1170, 556, 4, '#4e342e');
  box(ctx, 1130, 486, 30, 14, '#e0e0e0');
  poly(ctx, [[1200, 520], [1228, 520], [1224, 556], [1204, 556]], shade('#78909c', 0.7), '#37474f');
  vignette(ctx, 0.6);
}

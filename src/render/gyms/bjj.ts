import { STYLES } from '../../sim/styles';
import {
  VIEW_H, VIEW_W, WALL_BOTTOM, box, clock, concrete, cyc, disc, ellipse, extra, floorLayer, groundPair, label, lightPool, line,
  matFloor, osc, poly, seeded, shadow, texturedMat, vgrad, vignette, wallLayer,
} from './common';

const ROLL_A = extra({ ...STYLES.bjj.outfit }, 0.66);
const ROLL_B = extra({ ...STYLES.bjj.outfit, topColor: '#263238', accent: '#66bb6a', skin: '#c58c62', hair: '#151515' }, 0.62);
const FLOW = ['closedGuard', 'halfGuard', 'sideControl', 'mount'];
const STAGE = 150;

function plant(ctx: CanvasRenderingContext2D, x: number, t: number, ph: number): void {
  poly(ctx, [[x - 26, 520], [x + 26, 520], [x + 20, 556], [x - 20, 556]], '#eceff1', '#b0bec5');
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i - 3) * 0.36 + osc(t, 240, ph + i) * 0.05;
    const len = 60 + (i % 3) * 18;
    const ex = x + Math.cos(a) * len;
    const ey = 520 + Math.sin(a) * len;
    line(ctx, x, 520, ex, ey, 3, '#2e7d32');
    ellipse(ctx, ex, ey, 17, 9, i % 2 ? '#388e3c' : '#43a047', a);
  }
}

function sketch(ctx: CanvasRenderingContext2D, x: number, y: number, kind: number): void {
  const c = '#1565c0';
  ctx.strokeStyle = c;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  // zwei Strichmännchen: unten liegend, oben kniend
  ctx.beginPath();
  ctx.moveTo(x, y + 30);
  ctx.lineTo(x + 46, y + 30);
  if (kind === 0) {
    ctx.moveTo(x, y + 30);
    ctx.lineTo(x - 8, y + 10);
    ctx.lineTo(x + 18, y + 4);
  } else {
    ctx.moveTo(x + 20, y + 28);
    ctx.lineTo(x + 26, y + 6);
  }
  ctx.moveTo(x + 26, y + 6);
  ctx.lineTo(x + 34, y - 6);
  ctx.stroke();
  disc(ctx, x + 50, y + 28, 4, c);
  disc(ctx, x + 36, y - 10, 4, '#c62828');
}

/** Wand, Decke, Fenster, Schild, Whiteboard und Wandpolster – ändert sich nie. */
function bjjWall(ctx: CanvasRenderingContext2D): void {
  concrete(ctx, 0, 0, VIEW_W, WALL_BOTTOM, { seed: 91, base: '#e9eded' });
  vgrad(ctx, 0, 0, VIEW_W, WALL_BOTTOM, [[0, 'rgba(255,255,255,0.4)'], [1, 'rgba(180,190,195,0.25)']]);
  // Deckenpaneele mit LED-Leisten
  box(ctx, 0, 0, VIEW_W, 46, '#dfe4e6');
  for (const x of [120, 470, 820, 1170]) {
    box(ctx, x - 90, 18, 180, 8, '#ffffff');
    ellipse(ctx, x, 30, 160, 16, 'rgba(255,255,255,0.6)');
  }
  // Große Fensterfront oben rechts
  box(ctx, 860, 90, 360, 170, '#b3d4e6');
  // Stadt draußen im Tageslicht
  const r = seeded(92);
  for (let k = 0; k < 9; k++) {
    const h = 40 + r() * 90;
    box(ctx, 860 + k * 40, 260 - h, 36, h, k % 2 ? '#8fa9b8' : '#a3bccb');
    for (let w = 0; w < 4; w++) box(ctx, 866 + k * 40 + (w % 2) * 14, 270 - h + Math.floor(w / 2) * 16, 8, 8, 'rgba(255,255,255,0.35)');
  }
  vgrad(ctx, 860, 90, 360, 170, [[0, 'rgba(255,255,255,0.5)'], [1, 'rgba(120,170,200,0.3)']]);
  poly(ctx, [[880, 90], [940, 90], [880, 200]], 'rgba(255,255,255,0.3)');
  for (let i = 1; i < 4; i++) box(ctx, 860 + i * 90, 90, 4, 170, '#90a4ae');
  ctx.strokeStyle = '#90a4ae';
  ctx.lineWidth = 6;
  ctx.strokeRect(860, 90, 360, 170);

  // Schild
  box(ctx, 470, 80, 340, 74, '#1b1f22');
  label(ctx, 'NO-GI LAB', 640, 134, 44, '#66bb6a', { glow: 'rgba(102,187,106,0.7)' });

  // Whiteboard mit Positionsskizzen
  box(ctx, 70, 150, 330, 190, '#fbfbfb');
  ctx.strokeStyle = '#9e9e9e';
  ctx.lineWidth = 5;
  ctx.strokeRect(70, 150, 330, 190);
  box(ctx, 80, 340, 310, 8, '#bdbdbd');
  label(ctx, 'GUARD → PASS → MOUNT', 235, 178, 16, '#c62828');
  sketch(ctx, 100, 220, 0);
  line(ctx, 168, 236, 196, 236, 2, '#c62828');
  sketch(ctx, 210, 220, 1);
  line(ctx, 278, 236, 306, 236, 2, '#c62828');
  sketch(ctx, 320, 220, 1);
  label(ctx, 'Hüfte tief!', 160, 300, 16, '#1565c0', { rotate: -0.05 });
  label(ctx, 'Rahmen > Kraft', 300, 316, 16, '#2e7d32', { rotate: 0.03 });
  for (const [x, c] of [[110, '#c62828'], [130, '#1565c0'], [150, '#2e7d32']] as const) box(ctx, x, 336, 14, 5, c);

  // Wandpolster
  for (let x = 0; x < VIEW_W; x += 80) {
    box(ctx, x + 2, 420, 76, 140, '#2b3236');
    vgrad(ctx, x + 2, 420, 76, 140, [[0, 'rgba(255,255,255,0.1)'], [0.3, 'rgba(255,255,255,0.02)'], [1, 'rgba(0,0,0,0.25)']]);
    box(ctx, x + 2, 420, 76, 6, '#3b4449');
    box(ctx, x + 8, 430, 4, 120, 'rgba(255,255,255,0.08)');
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 6, 426, 68, 130);
    ctx.setLineDash([]);
  }
  box(ctx, 0, 414, VIEW_W, 6, '#66bb6a');
}

/** No-Gi Lab: helle Halle, Matten bis an die Wand, Whiteboard mit Positionen, Pflanzen, Rundenuhr, rollendes Paar. */
export function drawBjjGym(ctx: CanvasRenderingContext2D, t: number): void {
  wallLayer(ctx, 'gym-bjj-wall', bjjWall);

  // Rundenuhr: zählt von 5:00 herunter, Pause in Rot
  const round = 300 * 60;
  const rest = 60 * 60;
  const ct = cyc(t, round + rest) * (round + rest);
  const resting = ct >= round;
  const left = Math.ceil((resting ? round + rest - ct : round - ct) / 60);
  const txt = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  box(ctx, 560, 190, 160, 64, '#111');
  label(ctx, txt, 640, 238, 40, resting ? '#ef5350' : '#76ff03', { font: '"Courier New", monospace', glow: resting ? 'rgba(239,83,80,0.8)' : 'rgba(118,255,3,0.8)' });
  clock(ctx, 790, 214, 26, t);

  plant(ctx, 470, t, 0);
  plant(ctx, 1210, t, 2);

  // Matten bis an die Wand
  floorLayer(ctx, 'gym-bjj-floor', (c) => {
    matFloor(c, WALL_BOTTOM, VIEW_H, VIEW_W, { seed: 93, base: '#30373b', plank: 200, cross: 2 });
    vgrad(c, 0, WALL_BOTTOM, VIEW_W, VIEW_H - WALL_BOTTOM, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.4)']]);
    texturedMat(c, '#3a4348', 'rgba(102,187,106,0.5)', 94);
  });
  // LED-Licht spiegelt sich in den Matten, Schatten an der Wand
  for (const x of [120, 470, 820, 1170]) lightPool(ctx, x, 610, 170, 30, '255, 255, 255', 0.07);
  vgrad(ctx, 0, WALL_BOTTOM, VIEW_W, 14, [[0, 'rgba(0,0,0,0.35)'], [1, 'rgba(0,0,0,0)']]);

  // Rollendes Paar: Guard → Half Guard → Side Control → Mount
  const stage = Math.floor(t / STAGE) % FLOW.length;
  const local = (t % STAGE) / STAGE;
  const k = local < 0.7 ? 0 : (local - 0.7) / 0.3;
  const name = FLOW[stage];
  const next = FLOW[(stage + 1) % FLOW.length];
  const push = osc(t, 70) * 2;
  shadow(ctx, 1095, 556, 90, 0.3);
  groundPair(ctx, name, next === 'closedGuard' ? name : next, next === 'closedGuard' ? 0 : k, 1045 + push, 556, ROLL_A, ROLL_B, 0.72);

  // Wasserflasche und Handtuch am Rand
  ctx.fillStyle = '#29b6f6';
  ctx.beginPath();
  ctx.roundRect(160, 520, 18, 36, 5);
  ctx.fill();
  box(ctx, 163, 512, 12, 8, '#0277bd');
  box(ctx, 190, 544, 60, 12, '#66bb6a');
  vignette(ctx, 0.3);
}

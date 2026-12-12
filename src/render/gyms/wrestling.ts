import { STYLES } from '../../sim/styles';
import { POSES, STANCES } from '../poses';
import { lerpPose } from '../skeleton';
import {
  VIEW_H, VIEW_W, WALL_BOTTOM, box, bricks, clock, contactShadow, cyc, disc, ellipse, extra, figure, floorLayer, label, lightPool, line,
  mat, osc, planks, poly, shadow, texturedMat, vgrad, vignette, wallLayer, woodFloor,
} from './common';

const SHOOTER = extra({ ...STYLES.wrestling.outfit, topColor: '#c62828', bottomColor: '#c62828' }, 0.62);
const PARTNER = extra({ ...STYLES.wrestling.outfit, hair: '#2b1d12', skin: '#c99064' }, 0.6);

/** Ein Shoot-Drill: rein, kurz halten, zurück in die Stance. */
function shootPhase(c: number): number {
  if (c < 0.16) return c / 0.16;
  if (c < 0.42) return 1;
  if (c < 0.6) return 1 - (c - 0.42) / 0.18;
  return 0;
}

/** Wand, Paneele und Fenster der Turnhalle – ändert sich nie. */
function wrestlingWall(ctx: CanvasRenderingContext2D): void {
  // Wand: oben gestrichene Ziegel, unten Holzverkleidung
  bricks(ctx, 0, 0, VIEW_W, 400, { seed: 71, base: '#d4ccb8', mortar: '#b5ac97', bw: 40, bh: 18, vary: 0.035 });
  vgrad(ctx, 0, 0, VIEW_W, 400, [[0, 'rgba(60,50,40,0.25)'], [1, 'rgba(60,50,40,0)']]);
  planks(ctx, 0, 400, VIEW_W, WALL_BOTTOM - 400, { seed: 72, base: '#a07a4c', plank: 22, vertical: true, vary: 0.1 });
  vgrad(ctx, 0, 400, VIEW_W, WALL_BOTTOM - 400, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(40,25,10,0.3)']]);
  box(ctx, 0, 396, VIEW_W, 6, '#6d5232');
  box(ctx, 0, 396, VIEW_W, 1.5, 'rgba(255,255,255,0.25)');

  // Hohe Fenster mit Lichtbahnen
  for (const wx of [380, 560, 740, 920]) {
    box(ctx, wx, 30, 120, 90, '#cfe8ff');
    vgrad(ctx, wx, 30, 120, 90, [[0, 'rgba(255,255,255,0.7)'], [1, 'rgba(160,200,240,0.4)']]);
    // Baumkrone draußen, Spiegelung im Glas
    ellipse(ctx, wx + 30, 110, 40, 24, 'rgba(110,150,90,0.45)');
    poly(ctx, [[wx + 8, 30], [wx + 40, 30], [wx + 8, 80]], 'rgba(255,255,255,0.35)');
    box(ctx, wx - 6, 122, 132, 6, '#9a958a');
    box(ctx, wx + 58, 30, 4, 90, '#8a8a80');
    box(ctx, wx, 73, 120, 4, '#8a8a80');
    ctx.strokeStyle = '#7a7a70';
    ctx.lineWidth = 5;
    ctx.strokeRect(wx, 30, 120, 90);
  }
}

/** Ringerhalle Nord: alte Schulturnhalle mit Sprossenwand, Kletterseil, hohen Fenstern und Ringermatte. */
export function drawWrestlingGym(ctx: CanvasRenderingContext2D, t: number): void {
  wallLayer(ctx, 'gym-wrestling-wall', wrestlingWall);
  ctx.save();
  ctx.globalAlpha = 0.1 + 0.025 * osc(t, 700);
  for (const wx of [380, 560, 740, 920]) poly(ctx, [[wx, 120], [wx + 120, 120], [wx + 40, 640], [wx - 120, 640]], '#fffbe6');
  ctx.restore();

  // Aufgemalter Hallenname und Uhr
  label(ctx, 'RINGERHALLE NORD', 640, 200, 52, '#1e3a5f', { font: 'Impact, "Arial Black", sans-serif' });
  label(ctx, 'RINGERHALLE NORD', 637, 197, 52, '#90caf9', { font: 'Impact, "Arial Black", sans-serif' });
  box(ctx, 470, 214, 340, 5, '#c62828');
  clock(ctx, 1150, 120, 34, t);

  // Wimpel an einer Leine
  ctx.strokeStyle = '#555';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(380, 250);
  ctx.quadraticCurveTo(640, 290, 900, 250);
  ctx.stroke();
  for (let i = 0; i < 9; i++) {
    const x = 410 + i * 58;
    const y = 254 + Math.sin((i / 8) * Math.PI) * 18;
    const fl = osc(t, 110, i) * 3;
    poly(ctx, [[x - 12, y], [x + 12, y], [x + fl, y + 24]], i % 2 ? '#1565c0' : '#c62828');
  }

  // Sprossenwand links
  for (const x of [40, 110, 180]) {
    box(ctx, x, 230, 10, 330, '#a1784a');
    box(ctx, x + 60, 230, 10, 330, '#a1784a');
    for (let y = 246; y < 556; y += 22) box(ctx, x + 10, y, 50, 6, '#c49a63');
  }

  // Kletterseil, schwingt sacht
  const a = osc(t, 200) * 0.05;
  const rx = 330;
  const ex = rx + Math.sin(a) * 330;
  const ey = Math.cos(a) * 330;
  ctx.strokeStyle = '#c8a46a';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(rx, 0);
  ctx.quadraticCurveTo(rx + Math.sin(a) * 120, 170, ex, ey);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90,60,20,0.5)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(rx, 0);
  ctx.quadraticCurveTo(rx + Math.sin(a) * 120, 170, ex, ey);
  ctx.stroke();
  ctx.setLineDash([]);
  ellipse(ctx, ex, ey + 6, 7, 10, '#a8844a');

  // Mattenstapel und Medizinball
  for (let i = 0; i < 3; i++) box(ctx, 1110 + i * 4, 520 - i * 24, 150 - i * 8, 24, ['#1565c0', '#0d47a1', '#1976d2'][i]);
  disc(ctx, 1080, 538, 18, '#5d4037');
  line(ctx, 1064, 532, 1096, 544, 2, 'rgba(0,0,0,0.3)');

  // Boden: Hallenparkett, darauf dicke blaue Matte mit rotem Kreis
  floorLayer(ctx, 'gym-wrestling-floor', (c) => {
    woodFloor(c, WALL_BOTTOM, VIEW_H, VIEW_W, { seed: 73, base: '#b98c55', plank: 34, vary: 0.08 });
    line(c, 0, 576, VIEW_W, 576, 3, '#e8e2d0');
    mat(c, '#0d47a1', null, 596, 708, 134, 1146);
    texturedMat(c, '#1565c0', 'rgba(255,255,255,0.12)', 74, 602, 704, 150, 1130);
    c.strokeStyle = '#d32f2f';
    c.lineWidth = 10;
    c.beginPath();
    c.ellipse(640, 654, 420, 38, 0, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.55)';
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(640, 654, 60, 7, 0, 0, Math.PI * 2);
    c.stroke();
  });
  // Fensterlicht fällt auf Parkett und Matte, Schatten unter Matten und Sprossenwand
  for (const wx of [380, 560, 740, 920]) lightPool(ctx, wx - 40, 630, 90, 30, '255, 251, 230', 0.12 + 0.03 * osc(t, 700));
  contactShadow(ctx, 1185, 560, 90, 8, 0.4);
  contactShadow(ctx, 145, 560, 140, 8, 0.35);

  // Paar am Shoot-Drill (auf dem Parkett hinten)
  const c = cyc(t, 96);
  const k = shootPhase(c);
  const ax = 860;
  const bx = ax + 104 + k * 10;
  shadow(ctx, bx, 556, 30);
  figure(ctx, lerpPose(STANCES.wrestling, POSES.stumble, k * 0.3), bx, 556, -1, PARTNER, 0.72);
  shadow(ctx, ax + k * 26, 556, 34);
  figure(ctx, lerpPose(STANCES.wrestling, POSES.shoot, k), ax, 556, 1, SHOOTER, 0.72);
  // Kreidetafel: Strichliste zählt die Shoots mit
  box(ctx, 990, 286, 130, 90, '#2e3b32');
  ctx.strokeStyle = '#6d5232';
  ctx.lineWidth = 5;
  ctx.strokeRect(990, 286, 130, 90);
  label(ctx, 'SHOOTS', 1055, 306, 13, 'rgba(240,240,230,0.8)');
  const n = 1 + (Math.floor(t / 96) % 10);
  for (let i = 0; i < n; i++) {
    const gx = 1006 + Math.floor(i / 5) * 56;
    const idx = i % 5;
    if (idx < 4) line(ctx, gx + idx * 10, 322, gx + idx * 10, 362, 3, 'rgba(240,240,230,0.85)');
    else line(ctx, gx - 6, 356, gx + 36, 328, 3, 'rgba(240,240,230,0.85)');
  }

  vignette(ctx, 0.35);
}

import { STYLES } from '../../sim/styles';
import { STANCES, STRIKES } from '../poses';
import {
  VIEW_H, VIEW_W, WALL_BOTTOM, box, concrete, contactShadow, cyc, extra, figure, floorLayer, label, lightPool, line, osc, planks, poly,
  shadow, sinceImpact, strikePose, vgrad, vignette, wallLayer, wobble, woodFloor,
} from './common';

const KARATEKA = extra({ ...STYLES.karate.outfit, accent: '#3e2723' }, 0.66);
const KATA = extra({ ...STYLES.karate.outfit, accent: '#c62828', skin: '#c99064', hair: '#111' }, 0.6);

function makiwara(ctx: CanvasRenderingContext2D, x: number, flex: number): void {
  box(ctx, x - 16, 548, 32, 10, '#5d4037');
  ctx.save();
  ctx.translate(x, 552);
  ctx.rotate(flex);
  poly(ctx, [[-9, 0], [9, 0], [5, -140], [-5, -140]], '#a1887f', '#6d4c41', 1.5);
  box(ctx, -8, -134, 16, 36, '#d7c49e');
  for (let y = -132; y < -98; y += 5) line(ctx, -8, y, 8, y, 1, 'rgba(110,80,40,0.6)');
  line(ctx, -8, -120, 8, -116, 2, '#8d6e63');
  ctx.restore();
}

/** Kakejiku: Rolle mit abstrakten Pinselstrichen und rotem Siegel. */
function scroll(ctx: CanvasRenderingContext2D, x: number, y: number, t: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(osc(t, 380) * 0.012);
  line(ctx, -50, -6, 0, -40, 1.5, '#3e2723');
  line(ctx, 50, -6, 0, -40, 1.5, '#3e2723');
  box(ctx, -52, -8, 104, 10, '#4e342e');
  box(ctx, -44, 2, 88, 230, '#b89f74');
  box(ctx, -36, 14, 72, 200, '#f3ead6');
  ctx.strokeStyle = '#141414';
  ctx.lineCap = 'round';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(-14, 40);
  ctx.quadraticCurveTo(10, 36, 18, 52);
  ctx.moveTo(0, 46);
  ctx.quadraticCurveTo(-6, 90, -18, 118);
  ctx.moveTo(-2, 80);
  ctx.quadraticCurveTo(14, 104, 20, 128);
  ctx.stroke();
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-16, 150);
  ctx.quadraticCurveTo(4, 142, 16, 156);
  ctx.moveTo(2, 152);
  ctx.lineTo(-4, 190);
  ctx.stroke();
  box(ctx, 14, 188, 12, 12, '#c62828');
  box(ctx, -52, 230, 104, 12, '#4e342e');
  ctx.restore();
}

/** Weiße Wand mit Holzrahmen, Tafel, Fensterhintergrund und Spiegel – ändert sich nie. */
function karateWall(ctx: CanvasRenderingContext2D): void {
  concrete(ctx, 0, 0, VIEW_W, WALL_BOTTOM, { seed: 101, base: '#e8e1d4' });
  vgrad(ctx, 0, 0, VIEW_W, WALL_BOTTOM, [[0, 'rgba(255,255,255,0.25)'], [1, 'rgba(150,130,100,0.18)']]);
  for (const px of [0, 320, 960, 1280]) planks(ctx, px - 12, 0, 24, WALL_BOTTOM, { seed: px + 5, base: '#8d6e4a', plank: 24, vertical: true });
  planks(ctx, 0, 54, VIEW_W, 16, { seed: 102, base: '#8d6e4a', plank: 16 });
  box(ctx, 0, 70, VIEW_W, 3, 'rgba(0,0,0,0.15)');
  box(ctx, 0, 470, VIEW_W, 10, '#8d6e4a');
  planks(ctx, 0, 480, VIEW_W, WALL_BOTTOM - 480, { seed: 104, base: '#b89670', plank: 26, vertical: true, vary: 0.08 });
  vgrad(ctx, 0, 480, VIEW_W, WALL_BOTTOM - 480, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(60,40,20,0.25)']]);

  // Holztafel
  box(ctx, 480, 86, 320, 66, '#4e342e');
  planks(ctx, 486, 92, 308, 54, { seed: 105, base: '#6d4c41', plank: 18 });
  label(ctx, 'DOJO KIAI', 640, 132, 38, '#ef5350', { font: 'Georgia, "Times New Roman", serif' });
  box(ctx, 120, 130, 160, 200, '#cfe0c8');

  // Spiegel rechts
  vgrad(ctx, 980, 150, 280, 320, [[0, '#9fb0b8'], [1, '#6f838c']]);
  // Spiegelbild des Raums: Boden, Fensterlicht
  vgrad(ctx, 980, 400, 280, 70, [[0, 'rgba(210,180,130,0)'], [1, 'rgba(210,180,130,0.45)']]);
  ctx.save();
  ctx.globalAlpha = 0.18;
  for (let i = 0; i < 3; i++) poly(ctx, [[1000 + i * 90, 150], [1040 + i * 90, 150], [990 + i * 90, 470], [950 + i * 90, 470]], '#ffffff');
  ctx.restore();
  ctx.strokeStyle = '#8d6e4a';
  ctx.lineWidth = 6;
  ctx.strokeRect(980, 150, 280, 320);
}

/** Dojo Kiai: helles Holz, Spiegel, Makiwara, Schriftrolle und Kata im Hintergrund. */
export function drawKarateGym(ctx: CanvasRenderingContext2D, t: number): void {
  wallLayer(ctx, 'gym-karate-wall', karateWall);
  scroll(ctx, 640, 210, t);

  // Fenster mit Bambus draußen
  for (let i = 0; i < 5; i++) {
    const bx = 140 + i * 32 + osc(t, 210, i) * 4;
    line(ctx, bx, 330, bx + osc(t, 210, i) * 6, 130, 8, i % 2 ? '#7cb342' : '#558b2f', 'butt');
    for (let y = 160; y < 330; y += 40) box(ctx, bx - 5, y, 10, 3, '#33691e');
  }
  ctx.strokeStyle = '#8d6e4a';
  ctx.lineWidth = 8;
  ctx.strokeRect(120, 130, 160, 200);
  box(ctx, 198, 130, 4, 200, '#8d6e4a');

  // Heller Holzboden
  floorLayer(ctx, 'gym-karate-floor', (c) => {
    woodFloor(c, WALL_BOTTOM, VIEW_H, VIEW_W, { seed: 103, base: '#d2b083', plank: 70, vary: 0.07 });
    c.fillStyle = 'rgba(255,255,255,0.12)';
    c.fillRect(0, WALL_BOTTOM, VIEW_W, 10);
    // Spiegelung von Fenster und Spiegel im lackierten Boden
    vgrad(c, 120, WALL_BOTTOM, 160, 60, [[0, 'rgba(220,240,210,0.18)'], [1, 'rgba(220,240,210,0)']]);
    vgrad(c, 980, WALL_BOTTOM, 280, 70, [[0, 'rgba(200,215,225,0.16)'], [1, 'rgba(200,215,225,0)']]);
  });
  // Sonnenfleck auf dem Boden, Schatten unter dem Makiwara
  lightPool(ctx, 300, 600, 220, 46, '255, 240, 200', 0.22 + 0.04 * osc(t, 600));
  contactShadow(ctx, 448, 557, 30, 5, 0.45);

  // Makiwara-Arbeit: Gyaku-Zuki, der Pfosten federt nach
  const period = 80;
  const zuki = STRIKES.gyakuZuki;
  makiwara(ctx, 448, wobble(sinceImpact(t, period, zuki), 16, 40, 0.09));
  shadow(ctx, 370, 556, 34);
  figure(ctx, strikePose(STANCES.karate, zuki, cyc(t, period)), 370, 556, 1, KARATEKA, 0.74);

  // Kata vor dem Spiegel: langsam zwischen Stance, Lunge Punch und Front Kick
  const kc = cyc(t, 240);
  const tech = kc < 0.5 ? STRIKES.lungePunch : STRIKES.frontKick;
  const kp = strikePose(STANCES.karate, tech, (kc % 0.5) * 2);
  shadow(ctx, 1090, 556, 30);
  figure(ctx, kp, 1090, 556, -1, KATA, 0.7);

  vignette(ctx, 0.3);
}

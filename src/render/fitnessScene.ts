import { VIEW_H, VIEW_W } from './arena';
import { box, contactShadow, disc, glow, lightPool, line, matFloor, vgrad } from './gyms/common';
import { text } from './hud';
import { cachedLayer, concrete, haze } from './texture';

/** Leuchtfarbe des Studios „Eisenwerk“. */
export const FITNESS_SIGN = '#4fc3f7';
const SIGN = FITNESS_SIGN;
const FLOOR = 520;

/** Halle des Fitnessstudios: Betonwand mit Spiegeln, Leuchtschrift, Deckenlicht, Gummiboden, Hantelständer. */
export function drawFitnessHall(ctx: CanvasRenderingContext2D): void {
  cachedLayer(ctx, 'fitness-hall', 0, 0, VIEW_W, VIEW_H, hall);
}

function hall(ctx: CanvasRenderingContext2D): void {
  // Wand: Sichtbeton mit Schalungsfugen
  concrete(ctx, 0, 0, VIEW_W, FLOOR, { seed: 121, base: '#262c31' });
  for (let x = 0; x < VIEW_W; x += 250) box(ctx, x, 0, 2, FLOOR, 'rgba(0,0,0,0.35)');
  for (const y of [130, 390]) box(ctx, 0, y, VIEW_W, 2, 'rgba(0,0,0,0.3)');
  for (let x = 30; x < VIEW_W; x += 125) for (const y of [70, 260, 460]) disc(ctx, x, y, 3, 'rgba(0,0,0,0.35)');
  vgrad(ctx, 0, 0, VIEW_W, FLOOR, [[0, 'rgba(0,0,0,0.45)'], [1, 'rgba(0,0,0,0.05)']]);
  // Deckenleuchten: Lichtbänder und Lichtkegel auf der Wand
  for (const x of [200, 640, 1080]) {
    box(ctx, x - 90, 20, 180, 8, '#e3f2fd');
    glow(ctx, x, 30, 160, '220, 240, 255', 0.25);
    const g = ctx.createLinearGradient(0, 30, 0, FLOOR);
    g.addColorStop(0, 'rgba(220,240,255,0.1)');
    g.addColorStop(1, 'rgba(220,240,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 90, 30);
    ctx.lineTo(x + 90, 30);
    ctx.lineTo(x + 220, FLOOR);
    ctx.lineTo(x - 220, FLOOR);
    ctx.closePath();
    ctx.fill();
  }
  // Spiegel mit Rahmen, Spiegelbild der Halle und Glanzstreifen
  for (let i = 0; i < 4; i++) {
    const x = 80 + i * 300;
    box(ctx, x, 120, 240, 300, '#3a4650');
    vgrad(ctx, x, 330, 240, 90, [[0, 'rgba(20,24,28,0)'], [1, 'rgba(20,24,28,0.6)']]);
    box(ctx, x + 40, 140, 160, 4, 'rgba(227,242,253,0.25)');
    const g = ctx.createLinearGradient(x, 120, x + 240, 420);
    g.addColorStop(0, 'rgba(255,255,255,0.10)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.02)');
    g.addColorStop(1, 'rgba(255,255,255,0.08)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 120, 240, 300);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.moveTo(x + 30, 120);
    ctx.lineTo(x + 80, 120);
    ctx.lineTo(x + 20, 420);
    ctx.lineTo(x, 420);
    ctx.lineTo(x, 260);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#90a4ae';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, 120, 240, 300);
    box(ctx, x - 2, 421, 244, 4, 'rgba(0,0,0,0.35)');
  }
  // Leuchtschrift mit Schein
  ctx.save();
  ctx.shadowColor = SIGN;
  ctx.shadowBlur = 18;
  text(ctx, 'EISENWERK', VIEW_W - 60, 70, 40, SIGN, 'right');
  ctx.restore();
  glow(ctx, VIEW_W - 170, 58, 160, '79, 195, 247', 0.12);
  // Sockel
  box(ctx, 0, FLOOR - 10, VIEW_W, 10, '#1a1e22');
  box(ctx, 0, FLOOR - 10, VIEW_W, 1.5, 'rgba(255,255,255,0.1)');
  // Boden: Gummifliesen
  matFloor(ctx, FLOOR, VIEW_H, VIEW_W, { seed: 122, base: '#16191c', plank: 160, cross: 3 });
  vgrad(ctx, 0, FLOOR, VIEW_W, 24, [[0, 'rgba(0,0,0,0.45)'], [1, 'rgba(0,0,0,0)']]);
  for (const x of [200, 640, 1080]) lightPool(ctx, x, 600, 260, 50, '220, 240, 255', 0.07);
  // Hantelständer links hinten: Gestell mit Kanten, Kurzhanteln mit Griff
  contactShadow(ctx, 130, 532, 110, 8, 0.5);
  box(ctx, 40, 440, 180, 10, '#455a64');
  box(ctx, 40, 440, 180, 2, 'rgba(255,255,255,0.2)');
  box(ctx, 48, 450, 8, 80, '#455a64');
  box(ctx, 204, 450, 8, 80, '#455a64');
  for (let i = 0; i < 6; i++) {
    const cx = 64 + i * 26;
    line(ctx, cx - 9, 430, cx + 9, 430, 3, '#9e9e9e');
    disc(ctx, cx, 430, 11, i % 2 ? '#212121' : '#37474f');
    disc(ctx, cx - 3, 426, 4, 'rgba(255,255,255,0.12)');
  }
  haze(ctx, 40, 260, VIEW_W, '200, 220, 235', 0.03);
}

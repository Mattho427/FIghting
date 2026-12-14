import { VIEW_H, VIEW_W } from './arena';

/** Boden des Hinterzimmers (y). */
export const BACKROOM_FLOOR = 566;
const FLOOR = BACKROOM_FLOOR;

/** Kahler Raum hinter der Halle: Ziegel, eine nackte Glühbirne, Kisten. */
export function drawBackroom(ctx: CanvasRenderingContext2D, t: number, bulbX: number): void {
  ctx.fillStyle = '#1a1412';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Ziegel
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  for (let y = 20, row = 0; y < FLOOR; y += 34, row++) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(VIEW_W, y);
    for (let x = (row % 2) * 45; x < VIEW_W; x += 90) {
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 34);
    }
    ctx.stroke();
  }
  // Boden
  ctx.fillStyle = '#241b17';
  ctx.fillRect(0, FLOOR, VIEW_W, VIEW_H - FLOOR);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(0, FLOOR, VIEW_W, 4);
  // Kisten links
  ctx.fillStyle = '#3e2c22';
  ctx.fillRect(70, FLOOR - 120, 150, 120);
  ctx.fillRect(110, FLOOR - 200, 110, 80);
  ctx.strokeStyle = '#2a1d16';
  ctx.lineWidth = 3;
  ctx.strokeRect(70, FLOOR - 120, 150, 120);
  ctx.strokeRect(110, FLOOR - 200, 110, 80);
  // Glühbirne am Kabel, flackert ein wenig
  const flicker = 0.92 + 0.08 * Math.sin(t * 0.37) * Math.sin(t * 0.11);
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bulbX, 0);
  ctx.lineTo(bulbX, 118);
  ctx.stroke();
  const glow = ctx.createRadialGradient(bulbX, 130, 10, bulbX, 220, 560);
  glow.addColorStop(0, `rgba(255,214,150,${0.42 * flicker})`);
  glow.addColorStop(1, 'rgba(255,214,150,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = `rgba(255,236,190,${flicker})`;
  ctx.beginPath();
  ctx.arc(bulbX, 128, 11, 0, Math.PI * 2);
  ctx.fill();
}

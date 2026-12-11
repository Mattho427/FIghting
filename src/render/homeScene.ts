import { VIEW_H, VIEW_W, box, disc, glow, line, osc, poly, vgrad } from './gyms/common';

/** Bodenlinie in der Wohnung. */
export const HOME_FLOOR = 640;

/**
 * Kleine Wohnung über der Straße: Fenster mit Stadt, Bett links, Spind in der Mitte, Kalender rechts an der Wand.
 * morning = Morgenlicht statt Nachtlicht.
 */
export function drawHomeScene(ctx: CanvasRenderingContext2D, t: number, morning = false): void {
  // Wand und Boden
  vgrad(ctx, 0, 0, VIEW_W, HOME_FLOOR, morning ? [[0, '#4a4038'], [1, '#2e2722']] : [[0, '#23212b'], [1, '#17151c']]);
  for (let x = 0; x < VIEW_W; x += 64) box(ctx, x, 0, 2, HOME_FLOOR, 'rgba(0,0,0,0.12)');
  vgrad(ctx, 0, HOME_FLOOR, VIEW_W, VIEW_H - HOME_FLOOR, [[0, '#3b2c22'], [1, '#1d1511']]);
  for (let x = 0; x < VIEW_W; x += 110) line(ctx, x, HOME_FLOOR, x - 40, VIEW_H, 1, 'rgba(0,0,0,0.25)');
  box(ctx, 0, HOME_FLOOR - 10, VIEW_W, 10, '#1a1412');

  // Fenster mit Stadt
  const wx = 520;
  const wy = 90;
  const ww = 300;
  const wh = 220;
  box(ctx, wx - 10, wy - 10, ww + 20, wh + 20, '#3a3030');
  vgrad(ctx, wx, wy, ww, wh, morning ? [[0, '#f6b26b'], [0.6, '#fde3a7'], [1, '#c9d6df']] : [[0, '#070a18'], [1, '#1d2142']]);
  if (morning) {
    disc(ctx, wx + 230, wy + 150, 26, '#fff3c4');
    glow(ctx, wx + 230, wy + 150, 120, '255, 220, 150', 0.4);
  } else {
    disc(ctx, wx + 60, wy + 46, 16, '#f4efe0');
  }
  for (let k = 0; k < 6; k++) {
    const bx = wx + 6 + k * 50;
    const bh = 60 + ((k * 37) % 70);
    box(ctx, bx, wy + wh - bh, 44, bh, morning ? '#7d6a63' : '#10121f');
    if (!morning) for (let r = 0; r < 4; r++) if ((k + r) % 3 !== 0) box(ctx, bx + 8 + (r % 2) * 18, wy + wh - bh + 10 + r * 14, 6, 8, 'rgba(255,214,140,0.55)');
  }
  box(ctx, wx + ww / 2 - 3, wy, 6, wh, '#3a3030');
  box(ctx, wx, wy + wh / 2 - 3, ww, 6, '#3a3030');
  if (morning) glow(ctx, wx + ww / 2, wy + wh, 380, '255, 210, 150', 0.22);

  // Bett links
  box(ctx, 60, 520, 360, 90, '#5d4037');
  box(ctx, 70, 488, 340, 46, morning ? '#e8e2d6' : '#9fa8b5');
  poly(ctx, [[150, 488], [410, 488], [410, 534], [170, 534]], morning ? '#7986cb' : '#3949ab');
  box(ctx, 80, 470, 70, 30, '#f5f5f5');
  box(ctx, 54, 420, 14, 190, '#4e342e');
  box(ctx, 60, 610, 14, 30, '#3e2723');
  box(ctx, 406, 610, 14, 30, '#3e2723');

  // Spind in der Mitte (wie in der Halle)
  const lx = 560;
  box(ctx, lx, 360, 220, 280, '#37474f');
  for (let k = 0; k < 3; k++) {
    box(ctx, lx + 8 + k * 70, 368, 64, 264, '#546e7a');
    for (let v = 0; v < 5; v++) box(ctx, lx + 20 + k * 70, 384 + v * 9, 40, 3, '#263238');
    disc(ctx, lx + 64 + k * 70, 520, 4, '#cfd8dc');
  }
  // Springseil und Bandagen am Spind
  line(ctx, lx + 30, 360, lx + 10, 470, 3, '#e53935');
  line(ctx, lx + 10, 470, lx + 40, 470, 3, '#e53935');

  // Kalender rechts
  box(ctx, 880, 120, 330, 260, '#f2efe8');
  box(ctx, 880, 120, 330, 44, '#c62828');
  line(ctx, 1000, 110, 1000, 128, 4, '#555');
  line(ctx, 1090, 110, 1090, 128, 4, '#555');

  // Lampe
  const lamp = 0.85 + 0.15 * osc(t, 300);
  line(ctx, 420, 0, 420, 60, 2, '#222');
  poly(ctx, [[392, 86], [448, 86], [434, 60], [406, 60]], '#3b3b3b');
  if (!morning) glow(ctx, 420, 92, 260, '255, 214, 150', 0.2 * lamp);
}

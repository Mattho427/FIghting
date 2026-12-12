import { shade } from './color';
import { VIEW_H, VIEW_W, box, contactShadow, disc, ellipse, glow, lightPool, line, osc, planks, poly, seeded, speckle, vgrad, woodFloor } from './gyms/common';
import { cachedLayer, concrete } from './texture';

/** Bodenlinie in der Wohnung. */
export const HOME_FLOOR = 640;

/**
 * Kleine Wohnung über der Straße: Fenster mit Stadt, Bett links, Spind in der Mitte, Kalender rechts an der Wand.
 * morning = Morgenlicht statt Nachtlicht.
 */
export function drawHomeScene(ctx: CanvasRenderingContext2D, t: number, morning = false): void {
  cachedLayer(ctx, morning ? 'home-morning' : 'home-night', 0, 0, VIEW_W, VIEW_H, (c) => homeRoom(c, morning));
  // Lampe: Licht schwankt leicht, wirft einen Fleck auf Bett und Boden
  const lamp = 0.85 + 0.15 * osc(t, 300);
  if (!morning) {
    glow(ctx, 420, 92, 260, '255, 214, 150', 0.2 * lamp);
    lightPool(ctx, 420, 650, 300, 50, '255, 214, 150', 0.12 * lamp);
  }
  // Staub im Licht
  for (let i = 0; i < 10; i++) {
    const x = (morning ? 600 : 360) + ((i * 53 + t * 0.2) % 200);
    const y = 140 + ((i * 97 + t * (0.1 + (i % 3) * 0.05)) % 380);
    disc(ctx, x, y, 1 + (i % 2), morning ? 'rgba(255,236,200,0.35)' : 'rgba(255,220,170,0.2)');
  }
}

/** Alles Unbewegliche der Wohnung. */
function homeRoom(ctx: CanvasRenderingContext2D, morning: boolean): void {
  // Wand: Putz mit dezenter Streifentapete, unten Fußleiste
  concrete(ctx, 0, 0, VIEW_W, HOME_FLOOR, { seed: 111, base: morning ? '#4a4038' : '#24222c' });
  for (let x = 0; x < VIEW_W; x += 64) {
    box(ctx, x, 0, 32, HOME_FLOOR, morning ? 'rgba(255,240,220,0.035)' : 'rgba(255,255,255,0.02)');
    box(ctx, x, 0, 2, HOME_FLOOR, 'rgba(0,0,0,0.12)');
  }
  vgrad(ctx, 0, 0, VIEW_W, HOME_FLOOR, morning ? [[0, 'rgba(0,0,0,0.2)'], [1, 'rgba(0,0,0,0)']] : [[0, 'rgba(0,0,0,0.35)'], [1, 'rgba(0,0,0,0.1)']]);
  // Feuchtigkeitsfleck in der Ecke
  glow(ctx, 1240, 40, 120, '0, 0, 0', 0.25);
  woodFloor(ctx, HOME_FLOOR, VIEW_H, VIEW_W, { seed: 112, base: '#4a3426', plank: 56, vary: 0.12 });
  planks(ctx, 0, HOME_FLOOR - 12, VIEW_W, 12, { seed: 113, base: '#2a1f1a', plank: 12 });
  box(ctx, 0, HOME_FLOOR - 12, VIEW_W, 1.5, 'rgba(255,255,255,0.08)');
  vgrad(ctx, 0, HOME_FLOOR, VIEW_W, 20, [[0, 'rgba(0,0,0,0.4)'], [1, 'rgba(0,0,0,0)']]);

  // Teppich vor dem Bett
  poly(ctx, [[110, 652], [470, 652], [500, 704], [80, 704]], morning ? '#7a3b3b' : '#4a2626');
  poly(ctx, [[124, 657], [456, 657], [482, 699], [98, 699]], 'rgba(0,0,0,0)', 'rgba(230,200,150,0.35)', 2);
  speckle(ctx, 80, 652, 420, 52, 114, 120, 0.08);

  // Fenster mit Stadt, Fensterbank, Vorhänge
  const wx = 520;
  const wy = 90;
  const ww = 300;
  const wh = 220;
  box(ctx, wx - 14, wy - 14, ww + 28, wh + 28, '#2c2424');
  box(ctx, wx - 10, wy - 10, ww + 20, wh + 20, '#3a3030');
  vgrad(ctx, wx, wy, ww, wh, morning ? [[0, '#f6b26b'], [0.6, '#fde3a7'], [1, '#c9d6df']] : [[0, '#070a18'], [1, '#1d2142']]);
  if (morning) {
    disc(ctx, wx + 230, wy + 150, 26, '#fff3c4');
    glow(ctx, wx + 230, wy + 150, 120, '255, 220, 150', 0.4);
  } else {
    disc(ctx, wx + 60, wy + 46, 16, '#f4efe0');
    glow(ctx, wx + 60, wy + 46, 50, '244, 239, 224', 0.25);
    const r = seeded(115);
    for (let i = 0; i < 30; i++) disc(ctx, wx + r() * ww, wy + r() * wh * 0.5, 0.8, 'rgba(255,255,255,0.6)');
  }
  // zwei Reihen Häuser: hinten blasser
  for (const [row, dy, col] of [[0, 30, morning ? '#a8938a' : '#161a2b'], [1, 0, morning ? '#7d6a63' : '#10121f']] as const) {
    for (let k = 0; k < 7; k++) {
      const bx = wx - 10 + k * 46 + row * 20;
      const bh = 50 + ((k * 37 + row * 19) % 80) + dy;
      box(ctx, bx, wy + wh - bh, 40, bh, col);
      box(ctx, bx, wy + wh - bh, 40, 3, morning ? 'rgba(255,240,220,0.3)' : 'rgba(255,255,255,0.05)');
      if (!morning) for (let w = 0; w < 6; w++) if ((k + w + row) % 3 !== 0) box(ctx, bx + 6 + (w % 2) * 18, wy + wh - bh + 10 + Math.floor(w / 2) * 14, 6, 8, row ? 'rgba(255,214,140,0.55)' : 'rgba(255,214,140,0.25)');
    }
  }
  // Glas: Spiegelung
  poly(ctx, [[wx + 10, wy], [wx + 70, wy], [wx + 10, wy + 120]], 'rgba(255,255,255,0.06)');
  box(ctx, wx + ww / 2 - 3, wy, 6, wh, '#3a3030');
  box(ctx, wx, wy + wh / 2 - 3, ww, 6, '#3a3030');
  box(ctx, wx - 20, wy + wh + 10, ww + 40, 12, '#4a3c36');
  box(ctx, wx - 20, wy + wh + 10, ww + 40, 2, 'rgba(255,255,255,0.12)');
  vgrad(ctx, wx - 20, wy + wh + 22, ww + 40, 14, [[0, 'rgba(0,0,0,0.35)'], [1, 'rgba(0,0,0,0)']]);
  // Vorhänge mit Falten
  for (const [x0, dir] of [[wx - 60, 1], [wx + ww + 10, -1]] as const) {
    const base = morning ? '#8d6e63' : '#3e3550';
    box(ctx, x0, wy - 30, 50, wh + 70, base);
    for (let f = 0; f < 5; f++) {
      const fx = x0 + 5 + f * 10;
      vgrad(ctx, fx, wy - 30, 5, wh + 70, [[0, 'rgba(0,0,0,0.25)'], [1, 'rgba(0,0,0,0.1)']]);
      box(ctx, fx + 5, wy - 30, 2, wh + 70, 'rgba(255,255,255,0.06)');
    }
    box(ctx, x0 + (dir > 0 ? 0 : 0), wy + wh + 30, 50, 10, shade(base, 0.7));
  }
  box(ctx, wx - 80, wy - 36, ww + 160, 6, '#1e1a1a');
  if (morning) glow(ctx, wx + ww / 2, wy + wh, 380, '255, 210, 150', 0.22);

  // Plakat an der Wand
  box(ctx, 796, 414, 76, 104, 'rgba(0,0,0,0.3)');
  box(ctx, 792, 410, 76, 104, '#d8cfbd');
  box(ctx, 797, 415, 66, 40, '#8e2b20');
  disc(ctx, 830, 474, 16, '#3a2a22');
  box(ctx, 812, 484, 36, 26, '#3a2a22');
  speckle(ctx, 792, 410, 76, 104, 116, 40, 0.1);
  box(ctx, 792, 410, 76, 104, 'rgba(0,0,0,0.2)');

  // Bett links: Holzrahmen, Matratze, Decke mit Falten, Kissen
  contactShadow(ctx, 240, 640, 210, 10, 0.55);
  planks(ctx, 60, 520, 360, 90, { seed: 117, base: '#5d4037', plank: 30, vary: 0.08 });
  box(ctx, 60, 520, 360, 3, 'rgba(255,255,255,0.1)');
  box(ctx, 70, 488, 340, 46, morning ? '#e8e2d6' : '#9fa8b5');
  vgrad(ctx, 70, 488, 340, 46, [[0, 'rgba(255,255,255,0.15)'], [1, 'rgba(0,0,0,0.2)']]);
  const blanket = morning ? '#7986cb' : '#3949ab';
  poly(ctx, [[150, 486], [410, 486], [414, 536], [168, 536]], blanket);
  vgrad(ctx, 150, 486, 264, 50, [[0, 'rgba(255,255,255,0.12)'], [1, 'rgba(0,0,0,0.25)']]);
  for (const [x0, x1] of [[200, 230], [260, 300], [330, 350]]) {
    ctx.strokeStyle = shade(blanket, 0.65);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x0, 490);
    ctx.quadraticCurveTo((x0 + x1) / 2 + 6, 510, x1, 532);
    ctx.stroke();
  }
  box(ctx, 150, 486, 264, 6, shade(blanket, 1.25));
  ctx.fillStyle = '#f5f5f5';
  ctx.beginPath();
  ctx.roundRect(80, 466, 72, 30, 10);
  ctx.fill();
  vgrad(ctx, 80, 466, 72, 30, [[0, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,0.18)']]);
  planks(ctx, 54, 420, 14, 190, { seed: 118, base: '#4e342e', plank: 14, vertical: true });
  box(ctx, 60, 610, 14, 30, '#3e2723');
  box(ctx, 406, 610, 14, 30, '#3e2723');

  // Spind in der Mitte: Blech mit Glanz, Lüftungsschlitzen, Aufkleber
  const lx = 560;
  contactShadow(ctx, lx + 110, 640, 130, 8, 0.5);
  box(ctx, lx, 360, 220, 280, '#37474f');
  for (let k = 0; k < 3; k++) {
    const dx = lx + 8 + k * 70;
    box(ctx, dx, 368, 64, 264, '#546e7a');
    const g = ctx.createLinearGradient(dx, 0, dx + 64, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.12)');
    g.addColorStop(0.3, 'rgba(255,255,255,0.02)');
    g.addColorStop(1, 'rgba(0,0,0,0.2)');
    ctx.fillStyle = g;
    ctx.fillRect(dx, 368, 64, 264);
    for (let v = 0; v < 5; v++) {
      box(ctx, lx + 20 + k * 70, 384 + v * 9, 40, 3, '#263238');
      box(ctx, lx + 20 + k * 70, 387 + v * 9, 40, 1, 'rgba(255,255,255,0.15)');
    }
    disc(ctx, lx + 64 + k * 70, 520, 4, '#cfd8dc');
    disc(ctx, lx + 63 + k * 70, 519, 1.5, '#ffffff');
  }
  box(ctx, lx + 92, 560, 30, 20, '#ffca28');
  box(ctx, lx + 160, 440, 24, 24, '#e53935');
  // Springseil und Bandagen am Spind
  line(ctx, lx + 30, 360, lx + 10, 470, 3, '#e53935');
  line(ctx, lx + 10, 470, lx + 40, 470, 3, '#e53935');
  box(ctx, lx + 180, 340, 30, 20, '#f5f5f5');
  box(ctx, lx + 186, 344, 18, 12, 'rgba(0,0,0,0.15)');

  // Kalender rechts (Inhalt zeichnet der Bildschirm)
  box(ctx, 884, 124, 330, 260, 'rgba(0,0,0,0.3)');
  box(ctx, 880, 120, 330, 260, '#f2efe8');
  box(ctx, 880, 120, 330, 44, '#c62828');
  line(ctx, 1000, 110, 1000, 128, 4, '#555');
  line(ctx, 1090, 110, 1090, 128, 4, '#555');

  // Lampe
  line(ctx, 420, 0, 420, 60, 2, '#222');
  poly(ctx, [[392, 86], [448, 86], [434, 60], [406, 60]], '#3b3b3b');
  poly(ctx, [[406, 61], [412, 61], [396, 85], [392, 86]], 'rgba(255,255,255,0.15)');
  if (!morning) ellipse(ctx, 420, 87, 22, 4, 'rgba(255,236,190,0.9)');
}

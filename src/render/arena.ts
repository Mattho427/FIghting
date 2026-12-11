import { random } from '../core/rng';

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const FLOOR_Y = 640;

interface Spectator {
  x: number;
  y: number;
  s: number;
  shade: number;
  phase: number;
  arms: boolean;
  phone: boolean;
}

let crowd: Spectator[] | null = null;

function makeCrowd(): Spectator[] {
  const r = { seed: 1234 };
  const out: Spectator[] = [];
  for (let row = 0; row < 3; row++) {
    const y = 548 - row * 26;
    const n = 30 + row * 4;
    for (let i = 0; i < n; i++) {
      out.push({
        x: (i + random(r) * 0.8) * (VIEW_W / n) - 10,
        y: y + random(r) * 8,
        s: 1 - row * 0.12 + random(r) * 0.15,
        shade: 0.12 + row * -0.025 + random(r) * 0.06,
        phase: random(r) * Math.PI * 2,
        arms: random(r) < 0.25,
        phone: random(r) < 0.08,
      });
    }
  }
  // hintere Reihen zuerst zeichnen
  return out.sort((a, b) => a.y - b.y);
}

/**
 * Lagerhallen-Hintergrund mit Zuschauern, Lampen und Matte. `t` in Ticks, `hype` 0..1 bewegt die Menge,
 * `fill` 0..1 ist der Anteil der besetzten Plätze (Karriere: je bekannter, desto voller).
 */
export function drawArena(ctx: CanvasRenderingContext2D, t: number, hype = 0, fill = 1): void {
  // Wand
  const wall = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
  wall.addColorStop(0, '#0b0b0f');
  wall.addColorStop(0.6, '#17151a');
  wall.addColorStop(1, '#100e12');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Ziegel
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 1;
  for (let y = 20; y < 470; y += 22) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(VIEW_W, y);
    ctx.stroke();
    const off = (y / 22) % 2 === 0 ? 0 : 24;
    for (let x = off; x < VIEW_W; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 22);
      ctx.stroke();
    }
  }
  // Pfeiler
  for (const px of [90, 640, 1190]) {
    ctx.fillStyle = '#0d0c10';
    ctx.fillRect(px - 26, 0, 52, 520);
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    ctx.fillRect(px - 26, 0, 6, 520);
  }
  // Graffiti-Schriftzug
  ctx.save();
  ctx.font = 'bold 64px Impact, "Arial Black", sans-serif';
  ctx.fillStyle = 'rgba(200, 40, 40, 0.13)';
  ctx.translate(350, 210);
  ctx.rotate(-0.06);
  ctx.fillText('UNDERGROUND', 0, 0);
  ctx.restore();

  // Lampen und Lichtkegel
  for (const lx of [380, 900]) {
    const flicker = 0.9 + 0.1 * Math.sin(t * 0.21 + lx) * (Math.sin(t * 0.037 + lx) > 0.97 ? 1 : 0.1);
    const cone = ctx.createRadialGradient(lx, 60, 10, lx, 420, 420);
    cone.addColorStop(0, `rgba(255, 214, 150, ${0.28 * flicker})`);
    cone.addColorStop(1, 'rgba(255, 214, 150, 0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(lx - 20, 60);
    ctx.lineTo(lx + 20, 60);
    ctx.lineTo(lx + 330, FLOOR_Y + 40);
    ctx.lineTo(lx - 330, FLOOR_Y + 40);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2a2a2a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx, 0);
    ctx.lineTo(lx, 48);
    ctx.stroke();
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.moveTo(lx - 26, 62);
    ctx.lineTo(lx + 26, 62);
    ctx.lineTo(lx + 12, 46);
    ctx.lineTo(lx - 12, 46);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = `rgba(255, 230, 180, ${flicker})`;
    ctx.beginPath();
    ctx.ellipse(lx, 63, 14, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Zuschauer
  if (!crowd) crowd = makeCrowd();
  for (const [i, c] of crowd.entries()) {
    if (((i * 37) % 100) / 100 >= fill) continue;
    const bob = Math.sin(t * (0.08 + hype * 0.12) + c.phase) * (1.5 + hype * 4);
    const col = Math.round(255 * c.shade);
    ctx.fillStyle = `rgb(${col}, ${col - 2}, ${col + 3})`;
    const hx = c.x;
    const hy = c.y - 70 * c.s + bob;
    ctx.beginPath();
    ctx.ellipse(hx, hy + 44 * c.s, 22 * c.s, 40 * c.s, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(hx - 22 * c.s, hy + 44 * c.s, 44 * c.s, 60);
    ctx.beginPath();
    ctx.arc(hx, hy, 11 * c.s, 0, Math.PI * 2);
    ctx.fill();
    if (c.arms || hype > 0.6) {
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 7 * c.s;
      ctx.lineCap = 'round';
      const up = Math.sin(t * 0.15 + c.phase) * 8;
      ctx.beginPath();
      ctx.moveTo(hx - 16 * c.s, hy + 30 * c.s);
      ctx.lineTo(hx - 24 * c.s, hy - 18 * c.s + up);
      ctx.moveTo(hx + 16 * c.s, hy + 30 * c.s);
      ctx.lineTo(hx + 22 * c.s, hy - 14 * c.s - up);
      ctx.stroke();
    }
    if (c.phone) {
      ctx.fillStyle = 'rgba(170, 210, 255, 0.85)';
      ctx.fillRect(hx + 18 * c.s, hy - 22 * c.s, 7 * c.s, 11 * c.s);
    }
  }
  // Absperrung (Holzpaletten/Seil)
  ctx.strokeStyle = '#3a2a1a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 560);
  ctx.lineTo(VIEW_W, 560);
  ctx.stroke();

  // Boden
  const floor = ctx.createLinearGradient(0, 560, 0, VIEW_H);
  floor.addColorStop(0, '#1d1b1c');
  floor.addColorStop(1, '#0c0b0c');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 560, VIEW_W, VIEW_H - 560);
  // Matte
  ctx.fillStyle = '#3b1414';
  ctx.beginPath();
  ctx.moveTo(150, 600);
  ctx.lineTo(1130, 600);
  ctx.lineTo(1220, 700);
  ctx.lineTo(60, 700);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Flecken auf der Matte
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (const [x, y, rx] of [[420, 660, 40], [760, 680, 60], [980, 630, 30]]) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, rx * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Licht auf der Matte
  for (const lx of [380, 900]) {
    const pool = ctx.createRadialGradient(lx, FLOOR_Y, 10, lx, FLOOR_Y, 300);
    pool.addColorStop(0, 'rgba(255, 210, 150, 0.16)');
    pool.addColorStop(1, 'rgba(255, 210, 150, 0)');
    ctx.fillStyle = pool;
    ctx.fillRect(lx - 320, 580, 640, 140);
  }
}

/** Schatten unter einem Kämpfer. */
export function drawShadow(ctx: CanvasRenderingContext2D, x: number, w: number): void {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(x, FLOOR_Y + 4, w, 9, 0, 0, Math.PI * 2);
  ctx.fill();
}

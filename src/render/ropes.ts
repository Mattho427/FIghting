import { ARENA_LEFT, ARENA_RIGHT } from '../sim/constants';

/** Mattenecken: hinten links/rechts, vorn links/rechts (wie die Matte in arena.ts). */
const BACK: [number, number][] = [[150, 600], [1130, 600]];
const FRONT: [number, number][] = [[60, 700], [1220, 700]];
/** Höhe der drei Seile über der Matte. */
const HEIGHTS = [45, 85, 125];
const POST_H = 140;
const SAG = 5;
/** Feder der seitlichen Seile. */
const K = 0.15;
const DAMP = 0.12;
const MAX_BULGE = 30;
/** Stoß, wenn jemand nahe der Grenze niedergeht. */
const KNOCK = 14;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Ringseile mit Pfosten; die seitlichen Seile beulen aus, wenn ein Kämpfer hineindrückt, und schwingen nach. */
export class Ropes {
  /** Ausbeulung links/rechts in px nach außen. */
  bulge: [number, number] = [0, 0];
  private vel: [number, number] = [0, 0];
  private wasDown: boolean[] = [false, false];

  update(xs: [number, number], down: boolean[]): void {
    const target: [number, number] = [0, 0];
    for (let i = 0; i < 2; i++) {
      const x = xs[i];
      target[0] = Math.max(target[0], Math.max(0, ARENA_LEFT + 25 - x) * 1.2);
      target[1] = Math.max(target[1], Math.max(0, x - (ARENA_RIGHT - 25)) * 1.2);
      if (down[i] && !this.wasDown[i]) {
        if (x < ARENA_LEFT + 30) this.vel[0] += KNOCK;
        if (x > ARENA_RIGHT - 30) this.vel[1] += KNOCK;
      }
      this.wasDown[i] = !!down[i];
    }
    for (const s of [0, 1] as const) {
      this.vel[s] = this.vel[s] * (1 - DAMP) + K * (target[s] - this.bulge[s]);
      this.bulge[s] = clamp(this.bulge[s] + this.vel[s], -MAX_BULGE, MAX_BULGE);
      if (Math.abs(this.bulge[s]) === MAX_BULGE) this.vel[s] = 0;
    }
  }

  /** Hinten: Pfosten, hintere und seitliche Seile (hinter den Kämpfern). */
  drawBack(ctx: CanvasRenderingContext2D): void {
    for (const [x, y] of [...BACK, ...FRONT]) post(ctx, x, y, y === 700 ? 1 : 0.8);
    // hinten und vorn ohne Glanzkante: lange Striche über die ganze Breite kosten Zeichenzeit
    rope(ctx, BACK[0], BACK[1], 0, 3, 1, 0);
    // seitlich: vom hinteren zum vorderen Pfosten, nach außen ausgebeult
    rope(ctx, BACK[0], FRONT[0], -this.bulge[0], 3, 1, 0.9);
    rope(ctx, BACK[1], FRONT[1], this.bulge[1], 3, 1, 0.9);
  }

  /** Vorn: die vorderen Seile, schmal und durchscheinend, damit man die Kämpfer gut sieht. */
  drawFront(ctx: CanvasRenderingContext2D): void {
    rope(ctx, FRONT[0], FRONT[1], 0, 2, 0.5, 0);
  }
}

/** Drei Seile zwischen zwei Mattenpunkten; `bulge` schiebt die Mitte waagrecht. `light` 0 lässt die Glanzkante weg. */
function rope(ctx: CanvasRenderingContext2D, a: [number, number], b: [number, number], bulge: number, width: number, alpha: number, light: number): void {
  const colors = ['#8e1b1b', '#d8d2c8', '#8e1b1b'];
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  HEIGHTS.forEach((h, i) => {
    const mx = (a[0] + b[0]) / 2 + bulge * (0.6 + i * 0.2);
    const my = (a[1] + b[1]) / 2 - h + SAG;
    const shade = Math.round(255 * light);
    ctx.lineWidth = width;
    ctx.strokeStyle = colors[i];
    ctx.beginPath();
    ctx.moveTo(a[0], a[1] - h);
    ctx.quadraticCurveTo(mx, my + SAG, b[0], b[1] - h);
    ctx.stroke();
    if (light <= 0) return;
    // Glanzkante oben
    ctx.lineWidth = Math.min(width, 1);
    ctx.strokeStyle = `rgba(${shade},${shade},${shade},0.25)`;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1] - h - width * 0.3);
    ctx.quadraticCurveTo(mx, my + SAG - width * 0.3, b[0], b[1] - h - width * 0.3);
    ctx.stroke();
  });
  ctx.globalAlpha = 1;
}

/** Stahlpfosten mit Eckpolster. */
function post(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  const w = 9 * s;
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  g.addColorStop(0, '#2b2b2e');
  g.addColorStop(0.45, '#77777c');
  g.addColorStop(1, '#1d1d20');
  ctx.fillStyle = g;
  ctx.fillRect(x - w / 2, y - POST_H * s, w, POST_H * s);
  // Polster über den Seilen
  ctx.fillStyle = '#5a1010';
  ctx.beginPath();
  ctx.roundRect(x - w, y - (HEIGHTS[2] + 12) * s, w * 2, (HEIGHTS[2] - HEIGHTS[0] + 24) * s, 4 * s);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(x - w * 0.7, y - (HEIGHTS[2] + 10) * s, w * 0.35, (HEIGHTS[2] - HEIGHTS[0] + 20) * s);
  // Fuß
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, w * 1.4, 3 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

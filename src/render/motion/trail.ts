import type { Side } from '../../sim/types';
import type { FigureLook } from '../figure';
import type { Joints, Vec } from '../skeleton';

/** Die Enden, die eine Wischspur ziehen können. */
export type TipId = 'handN' | 'handF' | 'footN' | 'footF';

const TIPS: TipId[] = ['handN', 'handF', 'footN', 'footF'];
/** So viele Lagen je Ende bleiben gespeichert. */
const KEEP = 4;
/** Ab dieser Strecke je Schritt (px) zieht ein Ende eine Spur. */
const FAST = 12;
/** Ein größerer Sprung in einem Schritt ist keine Bewegung, sondern ein Neuanfang (Runde, Position). */
const JUMP = 160;
/** Halbe Gliedbreite am vorderen Ende der Spur. */
const WIDTH: Record<TipId, number> = { handN: 6, handF: 6, footN: 5, footF: 5 };

type History = Record<TipId, Vec[]>;
const empty = (): History => ({ handN: [], handF: [], footN: [], footF: [] });
const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);

/** Merkt sich die letzten Lagen von Händen und Füßen beider Kämpfer. */
export class Trails {
  private h: [History, History] = [empty(), empty()];

  /** Ein Animationsschritt: die gelösten Gelenke eines Kämpfers. */
  push(side: Side, j: Joints): void {
    const hist = this.h[side];
    for (const tip of TIPS) {
      const p = { x: j[tip].x, y: j[tip].y };
      const list = hist[tip];
      const last = list[list.length - 1];
      if (last && dist(last, p) > JUMP) list.length = 0;
      list.push(p);
      if (list.length > KEEP) list.shift();
    }
  }

  /** Die Spur eines Endes (3 Punkte, alt nach neu) oder [] ohne schnelle Bewegung. */
  get(side: Side, tip: TipId): Vec[] {
    const list = this.h[side][tip];
    if (list.length < 3) return [];
    const n = list.length;
    if (dist(list[n - 1], list[n - 2]) < FAST) return [];
    return list.slice(n - 3).map((p) => ({ ...p }));
  }

  reset(): void {
    this.h = [empty(), empty()];
  }
}

function rgba(hex: string, a: number): string {
  const v = parseInt(hex.slice(1, 7), 16);
  return `rgba(${(v >> 16) & 255}, ${(v >> 8) & 255}, ${v & 255}, ${a})`;
}

/** Wischspuren eines Kämpfers: verjüngt nach hinten, durchscheinend (vor der Figur zeichnen, also dahinter). */
export function drawTrails(ctx: CanvasRenderingContext2D, trails: Trails, side: Side, look: FigureLook): void {
  for (const tip of TIPS) {
    const pts = trails.get(side, tip);
    if (pts.length === 0) continue;
    const leg = tip === 'footN' || tip === 'footF';
    const color = leg && look.outfit.bottom === 'longPants' ? look.colors.bottomColor : look.outfit.skin;
    const w = WIDTH[tip];
    const widths = [2, (2 + w) / 2, w];
    const left: Vec[] = [];
    const right: Vec[] = [];
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      const len = Math.max(1e-6, dist(a, b));
      const nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
      left.push({ x: p.x + nx * widths[i], y: p.y + ny * widths[i] });
      right.push({ x: p.x - nx * widths[i], y: p.y - ny * widths[i] });
    });
    ctx.beginPath();
    ctx.moveTo(left[0].x, left[0].y);
    for (const p of left.slice(1)) ctx.lineTo(p.x, p.y);
    for (const p of right.reverse()) ctx.lineTo(p.x, p.y);
    ctx.closePath();
    ctx.fillStyle = rgba(color, 0.3);
    ctx.fill();
  }
}

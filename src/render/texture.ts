import { random } from '../core/rng';
import { mix, shade } from './color';

/** Fester Zufall: gleiche Saat → gleiche Zahlenfolge. */
export function rng(seed: number): () => number {
  const r = { seed };
  return () => random(r);
}

interface Layer {
  canvas: HTMLCanvasElement;
  scale: number;
}
const layers = new Map<string, Layer>();
/** Mehr Ebenen hält der Zwischenspeicher nicht (die am längsten unbenutzte fliegt raus). */
const MAX_LAYERS = 6;
/** Höchste Auflösung einer Ebene (Bildpunkte je Spielpunkt), damit der Speicher klein bleibt. */
const MAX_SCALE = 2;

/**
 * Mit welcher Auflösung eine Ebene neu gebaut wird, oder null: die vorhandene reicht.
 * Braucht ein Zoom mehr Auflösung, wird gleich mit der höchsten gebaut; weniger führt nie zu einem Neubau.
 */
export function layerScale(needed: number, stored: number | undefined): number | null {
  if (stored !== undefined && stored >= needed - 0.01) return null;
  return stored === undefined ? Math.min(MAX_SCALE, Math.max(1, needed)) : MAX_SCALE;
}

/**
 * Zeichnet eine unbewegliche Ebene (Rechteck x, y, w, h) einmal in eine eigene Leinwand und danach nur noch als Bild.
 * Ohne `document` (Tests) wird direkt gezeichnet. Die Ebene folgt der Bildschirmskalierung des Ziels.
 */
export function cachedLayer(ctx: CanvasRenderingContext2D, key: string, x: number, y: number, w: number, h: number, paint: (c: CanvasRenderingContext2D) => void): void {
  if (typeof document === 'undefined') {
    paint(ctx);
    return;
  }
  const t = typeof ctx.getTransform === 'function' ? ctx.getTransform() : null;
  const scale = Math.max(1, Math.min(MAX_SCALE, Math.hypot(t?.a ?? 1, t?.b ?? 0)));
  let layer = layers.get(key);
  if (layer) {
    // zuletzt benutzt: ans Ende der Reihe
    layers.delete(key);
    layers.set(key, layer);
  }
  const build = layerScale(scale, layer?.scale);
  if (build !== null) {
    const scale = build;
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(w * scale);
    canvas.height = Math.ceil(h * scale);
    const c = canvas.getContext('2d');
    if (!c) {
      paint(ctx);
      return;
    }
    c.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
    paint(c);
    layer = { canvas, scale };
    layers.delete(key);
    layers.set(key, layer);
    while (layers.size > MAX_LAYERS) layers.delete(layers.keys().next().value!);
  }
  // nur den sichtbaren Teil zeichnen (unter der Kamera ist das oft viel weniger)
  const inv = t && typeof t.inverse === 'function' ? t.inverse() : null;
  const cw = ctx.canvas?.width ?? 0;
  const ch = ctx.canvas?.height ?? 0;
  if (inv && cw > 0 && ch > 0 && t!.b === 0 && t!.c === 0) {
    const x0 = Math.max(x, inv.e);
    const y0 = Math.max(y, inv.f);
    const x1 = Math.min(x + w, inv.a * cw + inv.e);
    const y1 = Math.min(y + h, inv.d * ch + inv.f);
    if (x1 <= x0 || y1 <= y0) return;
    const s = layer!.scale;
    // unter der Kamera wird skaliert: ohne Glättung ist das im Software-Rasterer viel billiger
    const smooth = ctx.imageSmoothingEnabled;
    if (Math.abs(s - scale) > 0.01) ctx.imageSmoothingEnabled = false;
    ctx.drawImage(layer!.canvas, (x0 - x) * s, (y0 - y) * s, (x1 - x0) * s, (y1 - y0) * s, x0, y0, x1 - x0, y1 - y0);
    ctx.imageSmoothingEnabled = smooth;
    return;
  }
  ctx.drawImage(layer!.canvas, x, y, w, h);
}

/** Nur für Tests: Zwischenspeicher leeren. */
export function clearLayers(): void {
  layers.clear();
}

const rgba = (c: string, a: number): string => {
  const h = c.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((d) => d + d).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

/** Leichte Farbschwankung um eine Grundfarbe (−vary..+vary heller/dunkler). */
function vary(base: string, r: () => number, amount: number): string {
  const k = (r() * 2 - 1) * amount;
  return k >= 0 ? mix(base, '#ffffff', k) : shade(base, 1 + k);
}

/** Feine Körnung: viele winzige helle und dunkle Punkte. */
export function speckle(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, count: number, alpha = 0.06): void {
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = r() < 0.5 ? `rgba(255,255,255,${alpha * (0.5 + r())})` : `rgba(0,0,0,${alpha * 1.6 * (0.5 + r())})`;
    const s = 1 + r() * 2.2;
    ctx.fillRect(x + r() * w, y + r() * h, s, s * (0.6 + r() * 0.8));
  }
}

export interface BrickOpts {
  seed: number;
  base: string;
  mortar?: string;
  bw?: number;
  bh?: number;
  /** Farbschwankung 0..1 je Stein. */
  vary?: number;
}

/** Ziegelwand: versetzte Steine mit Farbschwankung, Fugen, Kanten im Licht und einzelnen Abplatzern. */
export function bricks(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, o: BrickOpts): void {
  const r = rng(o.seed);
  const bw = o.bw ?? 48;
  const bh = o.bh ?? 22;
  ctx.fillStyle = o.mortar ?? shade(o.base, 0.55);
  ctx.fillRect(x, y, w, h);
  for (let row = 0, yy = y; yy < y + h; row++, yy += bh) {
    const off = row % 2 ? -bw / 2 : 0;
    for (let xx = x + off; xx < x + w; xx += bw) {
      const c = vary(o.base, r, o.vary ?? 0.12);
      ctx.fillStyle = c;
      ctx.fillRect(xx + 1.5, yy + 1.5, bw - 3, bh - 3);
      // Oberkante im Licht, Unterkante im Schatten
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(xx + 1.5, yy + 1.5, bw - 3, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(xx + 1.5, yy + bh - 3.5, bw - 3, 2);
      if (r() < 0.08) {
        // Abplatzer
        ctx.fillStyle = shade(c, 0.7);
        ctx.beginPath();
        const cx = xx + 4 + r() * (bw - 8);
        ctx.ellipse(cx, yy + bh * (0.3 + r() * 0.4), 2 + r() * 4, 1.5 + r() * 2.5, r() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  speckle(ctx, x, y, w, h, o.seed + 1, Math.round((w * h) / 900));
}

export interface PlankOpts {
  seed: number;
  base: string;
  /** Breite der Bretter (bei waagrechten Brettern: Höhe). */
  plank?: number;
  vertical?: boolean;
  vary?: number;
}

/** Holz an Wand oder Möbel: Bretter mit Farbschwankung, Fugen, Maserung und Astlöchern. */
export function planks(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, o: PlankOpts): void {
  const r = rng(o.seed);
  const p = o.plank ?? 26;
  const along = o.vertical ? h : w;
  const across = o.vertical ? w : h;
  const rect = (a: number, b: number, la: number, lb: number) =>
    o.vertical ? ctx.fillRect(x + b, y + a, lb, la) : ctx.fillRect(x + a, y + b, la, lb);
  for (let b = 0; b < across; b += p) {
    const wide = Math.min(p, across - b);
    // Bretter sind unterschiedlich lang, Stöße versetzt
    for (let a = -r() * 160; a < along; ) {
      const len = 140 + r() * 220;
      const c = vary(o.base, r, o.vary ?? 0.1);
      ctx.fillStyle = c;
      rect(Math.max(0, a), b, Math.min(len, along - Math.max(0, a)), wide);
      // Maserung: feine Linien längs
      ctx.strokeStyle = rgba(shade(c, 0.6), 0.35);
      ctx.lineWidth = 1;
      for (let g = 0; g < 3; g++) {
        const off = b + 3 + r() * (wide - 6);
        const a0 = Math.max(0, a);
        const a1 = Math.min(along, a + len);
        const bend = (r() - 0.5) * 4;
        ctx.beginPath();
        if (o.vertical) {
          ctx.moveTo(x + off, y + a0);
          ctx.quadraticCurveTo(x + off + bend, y + (a0 + a1) / 2, x + off, y + a1);
        } else {
          ctx.moveTo(x + a0, y + off);
          ctx.quadraticCurveTo(x + (a0 + a1) / 2, y + off + bend, x + a1, y + off);
        }
        ctx.stroke();
      }
      if (r() < 0.12) {
        ctx.fillStyle = rgba(shade(c, 0.45), 0.7);
        ctx.beginPath();
        const ka = a + len * (0.2 + r() * 0.6);
        const kb = b + wide * (0.3 + r() * 0.4);
        ctx.ellipse(o.vertical ? x + kb : x + ka, o.vertical ? y + ka : y + kb, 3.2, 1.6, o.vertical ? Math.PI / 2 : 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Stoßfuge
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      if (a + len < along) rect(a + len - 1, b, 2, wide);
      a += len;
    }
    // Längsfuge
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    rect(0, b, along, 1.5);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    rect(0, b + 1.5, along, 1);
  }
}

export interface FloorOpts {
  seed: number;
  base: string;
  /** Fluchtpunkt x (Bildmitte). */
  vx?: number;
  /** Bretter- bzw. Bahnbreite an der Unterkante. */
  plank?: number;
  vary?: number;
}

/** Holzboden in Perspektive (y0 hinten bis y1 vorn, volle Breite): Dielen laufen auf einen Fluchtpunkt zu. */
export function woodFloor(ctx: CanvasRenderingContext2D, y0: number, y1: number, w: number, o: FloorOpts): void {
  const r = rng(o.seed);
  const vx = o.vx ?? w / 2;
  const vy = y0 - 700;
  const k = (y0 - vy) / (y1 - vy);
  const p = o.plank ?? 70;
  const xAt = (xb: number, yy: number) => vx + (xb - vx) * ((yy - vy) / (y1 - vy));
  for (let xb = vx - Math.ceil((vx + w / k) / p) * p; xb < w / k + p; xb += p) {
    const xb2 = xb + p;
    if (xAt(xb2, y0) < -40 && xAt(xb2, y1) < -40) continue;
    if (xAt(xb, y0) > w + 40 && xAt(xb, y1) > w + 40) continue;
    // Brett in Abschnitte teilen (Stöße)
    let ya = y0;
    while (ya < y1) {
      const yb = Math.min(y1, ya + 18 + r() * 60);
      const c = vary(o.base, r, o.vary ?? 0.09);
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(xAt(xb, ya), ya);
      ctx.lineTo(xAt(xb2, ya), ya);
      ctx.lineTo(xAt(xb2, yb), yb);
      ctx.lineTo(xAt(xb, yb), yb);
      ctx.closePath();
      ctx.fill();
      // Maserung
      ctx.strokeStyle = rgba(shade(c, 0.62), 0.32);
      ctx.lineWidth = 1;
      for (let g = 1; g < 3; g++) {
        const f = g / 3 + (r() - 0.5) * 0.12;
        ctx.beginPath();
        ctx.moveTo(xAt(xb + p * f, ya), ya);
        ctx.lineTo(xAt(xb + p * f, yb), yb);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(xAt(xb, yb), yb - 0.5, xAt(xb2, yb) - xAt(xb, yb), 1.2);
      ya = yb;
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(xAt(xb, y0), y0);
    ctx.lineTo(xAt(xb, y1), y1);
    ctx.stroke();
  }
  // Glanz: hinten heller (Reflexion), vorn dunkler
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, 'rgba(255,255,255,0.07)');
  g.addColorStop(0.5, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.25)');
  ctx.fillStyle = g;
  ctx.fillRect(0, y0, w, y1 - y0);
}

/** Mattenbahnen oder Gummifliesen in Perspektive: Fugen zum Fluchtpunkt, Querfugen, Körnung, Abrieb. */
export function matFloor(ctx: CanvasRenderingContext2D, y0: number, y1: number, w: number, o: FloorOpts & { cross?: number }): void {
  const r = rng(o.seed);
  const vx = o.vx ?? w / 2;
  const vy = y0 - 700;
  const p = o.plank ?? 160;
  const xAt = (xb: number, yy: number) => vx + (xb - vx) * ((yy - vy) / (y1 - vy));
  ctx.fillStyle = o.base;
  ctx.fillRect(0, y0, w, y1 - y0);
  // Bahnen leicht unterschiedlich
  for (let xb = vx - p * 12; xb < vx + p * 12; xb += p) {
    ctx.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.05)';
    ctx.beginPath();
    ctx.moveTo(xAt(xb, y0), y0);
    ctx.lineTo(xAt(xb + p, y0), y0);
    ctx.lineTo(xAt(xb + p, y1), y1);
    ctx.lineTo(xAt(xb, y1), y1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.32)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(xAt(xb, y0), y0);
    ctx.lineTo(xAt(xb, y1), y1);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(xAt(xb, y0) + 1.5, y0);
    ctx.lineTo(xAt(xb, y1) + 1.5, y1);
    ctx.stroke();
  }
  // Querfugen, nach vorn weiter auseinander
  const n = o.cross ?? 3;
  for (let i = 1; i <= n; i++) {
    const f = i / (n + 1);
    const yy = y0 + (y1 - y0) * f * f * 0.6 + (y1 - y0) * f * 0.4;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, yy, w, 1.6);
  }
  speckle(ctx, 0, y0, w, y1 - y0, o.seed + 7, Math.round((w * (y1 - y0)) / 260), 0.05);
  // Abrieb: hellere, weiche Flecken
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.02 + r() * 0.025})`;
    ctx.beginPath();
    ctx.ellipse(r() * w, y0 + 10 + r() * (y1 - y0 - 10), 40 + r() * 90, 6 + r() * 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Beton: Flecken, Körnung, feine Risse. */
export function concrete(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, o: { seed: number; base: string }): void {
  const r = rng(o.seed);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = o.base;
  ctx.fillRect(x, y, w, h);
  // weiche Flecken (helle und dunkle Wolken im Material)
  for (let i = 0; i < Math.max(2, Math.round((w * h) / 9000)); i++) {
    const light = r() < 0.5;
    const a = light ? 0.02 + r() * 0.035 : 0.035 + r() * 0.05;
    lightPool(ctx, x + r() * w, y + r() * h, 30 + r() * 80, 14 + r() * 40, light ? '255,255,255' : '0,0,0', a);
  }
  speckle(ctx, x, y, w, h, o.seed + 3, Math.round((w * h) / 500), 0.07);
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 1;
  for (let i = 0; i < Math.max(1, Math.round((w * h) / 120000)); i++) {
    let cx = x + r() * w;
    let cy = y + r() * h;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 6; s++) {
      cx += (r() - 0.5) * 30;
      cy += r() * 18;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Lichtfleck auf dem Boden (flache Ellipse, weicher Rand). */
export function lightPool(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, rgb: string, a: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(0.6, `rgba(${rgb},${a * 0.45})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
  ctx.restore();
}

/** Dunst: weiches waagrechtes Band (z. B. Rauch unter der Decke, Staub über dem Boden). */
export function haze(ctx: CanvasRenderingContext2D, y0: number, y1: number, w: number, rgb: string, a: number): void {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, `rgba(${rgb},0)`);
  g.addColorStop(0.5, `rgba(${rgb},${a})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, y0, w, y1 - y0);
}

/** Abdunkelung zu den Rändern hin (lenkt den Blick zur Mitte). */
export function vignette(ctx: CanvasRenderingContext2D, w: number, h: number, a: number): void {
  const g = ctx.createRadialGradient(w / 2, h * 0.55, h * 0.35, w / 2, h * 0.55, w * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${a})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

/** Weicher Schatten unter einem Gerät oder Möbel auf dem Boden. */
export function contactShadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, a = 0.4): void {
  lightPool(ctx, x, y, rx, ry, '0,0,0', a);
}

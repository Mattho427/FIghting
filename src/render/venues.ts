import { shade } from './color';
import { LAMPS } from './light';
import { cachedLayer, concrete, haze, lightPool, matFloor, rng, speckle, vignette } from './texture';
import { VENUES, type VenueId } from '../sim/venue';

/** Bild der Schauplätze außer dem Ring: Rückwand, Boden, Rand statt Seilen, Regen. */

const W = 1280;
const H = 720;
const BACK_Y = 600;
const FRONT_Y = 700;
/** Regenfarbe (nur auf dem Dach). */
export const RAIN = 'rgba(175, 195, 225, 0.32)';

/** Wo eine Linie, die hinten bei `x` liegt, vorn auf dem Boden ankommt (Perspektive der Matte). */
export const frontX = (x: number): number => 640 + (x - 640) * (580 / 490);

/** Grenzen auf dem Boden hinten (etwas innen, wie die Matte im Ring). */
function bounds(id: VenueId): [number, number] {
  const v = VENUES[id];
  return [v.left + 10, v.right - 10];
}

function quad(ctx: CanvasRenderingContext2D, l: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(l, BACK_Y);
  ctx.lineTo(r, BACK_Y);
  ctx.lineTo(frontX(r), FRONT_Y);
  ctx.lineTo(frontX(l), FRONT_Y);
  ctx.closePath();
}

// ---------- Rückwände (0..560, einmal gezeichnet) ----------

function garageBack(ctx: CanvasRenderingContext2D): void {
  concrete(ctx, 0, 0, W, 560, { seed: 41, base: '#2b2b2f' });
  // niedrige Decke mit Unterzügen
  const ceil = ctx.createLinearGradient(0, 0, 0, 170);
  ceil.addColorStop(0, '#0c0c0e');
  ceil.addColorStop(1, '#1d1d21');
  ctx.fillStyle = ceil;
  ctx.fillRect(0, 0, W, 170);
  ctx.fillStyle = '#141417';
  for (const y of [40, 110]) ctx.fillRect(0, y, W, 16);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (const y of [40, 110]) ctx.fillRect(0, y + 14, W, 2);
  // Pfeiler mit Warnstreifen und Ebenen-Schild
  for (const px of [110, 640, 1170]) {
    concrete(ctx, px - 34, 150, 68, 410, { seed: px + 3, base: '#38383c' });
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(px + 24, 150, 10, 410);
    ctx.save();
    ctx.beginPath();
    ctx.rect(px - 34, 470, 68, 60);
    ctx.clip();
    ctx.fillStyle = '#c9a227';
    ctx.fillRect(px - 34, 470, 68, 60);
    ctx.fillStyle = '#151515';
    ctx.beginPath();
    for (let k = -80; k < 80; k += 24) {
      ctx.moveTo(px + k, 530);
      ctx.lineTo(px + k + 12, 530);
      ctx.lineTo(px + k + 72, 470);
      ctx.lineTo(px + k + 60, 470);
      ctx.closePath();
    }
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#1f4f9a';
    ctx.fillRect(px - 22, 230, 44, 44);
    ctx.fillStyle = '#e8eef8';
    ctx.font = 'bold 30px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('P2', px, 253);
  }
  // Ausfahrt-Schild
  ctx.fillStyle = '#1d6b3a';
  ctx.fillRect(330, 190, 150, 34);
  ctx.fillStyle = '#e8f4ea';
  ctx.font = 'bold 20px Impact, "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AUSFAHRT →', 405, 208);
  // Neonröhren mit kaltem Licht
  for (const lx of [260, 520, 780, 1040]) {
    lightPool(ctx, lx, 200, 260, 140, '190, 215, 255', 0.09);
    ctx.fillStyle = '#e9f2ff';
    ctx.fillRect(lx - 60, 170, 120, 6);
    lightPool(ctx, lx, 173, 90, 12, '210, 230, 255', 0.5);
  }
  haze(ctx, 180, 420, W, '150, 160, 175', 0.06);
  vignette(ctx, W, H, 0.5);
}

function roofBack(ctx: CanvasRenderingContext2D): void {
  const sky = ctx.createLinearGradient(0, 0, 0, 470);
  sky.addColorStop(0, '#05070f');
  sky.addColorStop(0.7, '#141a2b');
  sky.addColorStop(1, '#2a2430');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, 560);
  // Schein der Stadt am Horizont
  lightPool(ctx, 640, 470, 900, 160, '255, 150, 90', 0.12);
  // Häuser mit erleuchteten Fenstern
  const r = rng(73);
  const windows: [number, number][] = [];
  for (let x = -20; x < W; ) {
    const w = 50 + r() * 90;
    const top = 220 + r() * 200;
    ctx.fillStyle = shade('#151821', 0.8 + r() * 0.4);
    ctx.fillRect(x, top, w, 470 - top);
    for (let wy = top + 10; wy < 460; wy += 16) {
      for (let wx = x + 8; wx < x + w - 10; wx += 14) if (r() < 0.22) windows.push([wx, wy]);
    }
    x += w + 4 + r() * 10;
  }
  ctx.fillStyle = 'rgba(255, 214, 140, 0.55)';
  ctx.beginPath();
  for (const [x, y] of windows) ctx.rect(x, y, 6, 8);
  ctx.fill();
  // Wasserturm und Antenne mit rotem Licht
  ctx.fillStyle = '#0d0f15';
  ctx.fillRect(980, 250, 90, 70);
  ctx.beginPath();
  ctx.moveTo(975, 250);
  ctx.lineTo(1025, 215);
  ctx.lineTo(1075, 250);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(990, 320, 6, 150);
  ctx.fillRect(1054, 320, 6, 150);
  ctx.fillRect(300, 120, 4, 230);
  lightPool(ctx, 302, 120, 14, 14, '255, 40, 40', 0.8);
  // Brüstung hinten
  concrete(ctx, 0, 470, W, 90, { seed: 77, base: '#2a2a2c' });
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, 470, W, 3);
  // Strahler auf Masten
  for (const lx of [180, 1100]) {
    ctx.fillStyle = '#111';
    ctx.fillRect(lx - 3, 150, 6, 330);
    ctx.fillRect(lx - 22, 140, 44, 16);
    lightPool(ctx, lx, 160, 220, 120, '230, 235, 255', 0.1);
    lightPool(ctx, lx, 150, 30, 10, '240, 245, 255', 0.7);
  }
  vignette(ctx, W, H, 0.45);
}

function warehouseBack(ctx: CanvasRenderingContext2D): void {
  // Wellblech
  ctx.fillStyle = '#2b2e2c';
  ctx.fillRect(0, 0, W, 560);
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  ctx.beginPath();
  for (let x = 0; x < W; x += 14) ctx.rect(x, 0, 5, 560);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  for (let x = 8; x < W; x += 14) ctx.rect(x, 0, 3, 560);
  ctx.fill();
  const dark = ctx.createLinearGradient(0, 0, 0, 560);
  dark.addColorStop(0, 'rgba(4,4,6,0.85)');
  dark.addColorStop(0.6, 'rgba(8,8,10,0.45)');
  dark.addColorStop(1, 'rgba(8,8,10,0.6)');
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, W, 560);
  // Hochregale mit Kisten
  const r = rng(91);
  for (const [x0, x1] of [[20, 420], [860, 1260]]) {
    for (let y = 150; y < 520; y += 92) {
      for (let x = x0 + 12; x < x1 - 40; x += 48 + r() * 20) {
        if (r() < 0.25) continue;
        const h = 40 + r() * 34;
        ctx.fillStyle = shade('#6b4f2e', 0.45 + r() * 0.3);
        ctx.fillRect(x, y + 80 - h, 40 + r() * 10, h);
      }
      ctx.fillStyle = '#1d3d66';
      ctx.fillRect(x0, y + 80, x1 - x0, 8);
    }
    ctx.fillStyle = '#b5561f';
    for (let x = x0; x <= x1; x += (x1 - x0) / 4) ctx.fillRect(x - 4, 130, 8, 430);
  }
  // Rolltor in der Mitte
  ctx.fillStyle = '#202322';
  ctx.fillRect(470, 200, 340, 360);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.beginPath();
  for (let y = 206; y < 560; y += 12) ctx.rect(470, y, 340, 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(200, 40, 40, 0.18)';
  ctx.font = 'bold 44px Impact, "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TOR 4', 640, 300);
  // Hallenlampen
  for (const lx of LAMPS) {
    lightPool(ctx, lx, 140, 280, 200, '255, 205, 140', 0.1);
    ctx.fillStyle = '#1b1b1b';
    ctx.fillRect(lx - 1, 0, 2, 70);
    ctx.beginPath();
    ctx.moveTo(lx - 34, 92);
    ctx.lineTo(lx + 34, 92);
    ctx.lineTo(lx + 10, 70);
    ctx.lineTo(lx - 10, 70);
    ctx.closePath();
    ctx.fill();
    lightPool(ctx, lx, 94, 40, 10, '255, 230, 180', 0.6);
  }
  haze(ctx, 60, 360, W, '150, 140, 125', 0.08);
  vignette(ctx, W, H, 0.5);
}

function shipBack(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#1e2225';
  ctx.fillRect(0, 0, W, 560);
  // Platten mit Nähten und Nieten
  const r = rng(53);
  for (let y = 0; y < 560; y += 70) {
    for (let x = (y / 70) % 2 ? -60 : 0; x < W; x += 120) {
      ctx.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(x, y, 118, 68);
    }
  }
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  for (let y = 0; y < 560; y += 70) ctx.rect(0, y, W, 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(200, 200, 200, 0.12)';
  ctx.beginPath();
  for (let y = 8; y < 560; y += 70) for (let x = 6; x < W; x += 20) ctx.rect(x, y, 2, 2);
  ctx.fill();
  // Rost läuft herunter
  for (let i = 0; i < 14; i++) {
    const x = r() * W;
    const g = ctx.createLinearGradient(0, 150, 0, 520);
    g.addColorStop(0, 'rgba(120, 55, 25, 0.22)');
    g.addColorStop(1, 'rgba(120, 55, 25, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 150, 6 + r() * 16, 370);
  }
  // Spanten
  for (let x = 80; x < W; x += 280) {
    ctx.fillStyle = '#15181a';
    ctx.fillRect(x - 14, 0, 28, 560);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(x - 14, 0, 4, 560);
  }
  ctx.fillStyle = 'rgba(230, 230, 220, 0.1)';
  ctx.font = 'bold 40px Impact, "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LADERAUM 3', 640, 330);
  // niedrige Decke mit Rohren und Ventilen
  const ceil = ctx.createLinearGradient(0, 0, 0, 230);
  ceil.addColorStop(0, '#08090a');
  ceil.addColorStop(1, '#16191b');
  ctx.fillStyle = ceil;
  ctx.fillRect(0, 0, W, 230);
  for (const [y, w, c] of [[180, 18, '#2c3134'], [205, 12, '#4a3a2a'], [150, 10, '#2f2f36']] as const) {
    ctx.fillStyle = c;
    ctx.fillRect(0, y, W, w);
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    ctx.fillRect(0, y + 2, W, 2);
  }
  ctx.strokeStyle = '#8a1d1d';
  ctx.lineWidth = 4;
  for (const vx of [230, 760, 1130]) {
    ctx.beginPath();
    ctx.arc(vx, 189, 14, 0, Math.PI * 2);
    ctx.stroke();
  }
  // rote Notlampen
  for (const lx of [200, 640, 1080]) {
    lightPool(ctx, lx, 250, 240, 160, '255, 70, 40', 0.08);
    lightPool(ctx, lx, 236, 16, 10, '255, 90, 60', 0.9);
  }
  haze(ctx, 200, 480, W, '120, 120, 125', 0.06);
  vignette(ctx, W, H, 0.6);
}

// ---------- Böden (560..720, einmal gezeichnet) ----------

function cageFloor(ctx: CanvasRenderingContext2D): void {
  concrete(ctx, 0, 560, W, H - 560, { seed: 61, base: '#18181a' });
  ctx.save();
  quad(ctx, 150, 1130);
  ctx.clip();
  matFloor(ctx, 600, 700, W, { seed: 63, base: '#262b33', plank: 160, cross: 1 });
  ctx.save();
  ctx.translate(640, 650);
  ctx.scale(1, 0.3);
  ctx.strokeStyle = 'rgba(200, 40, 40, 0.35)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.ellipse(0, 0, 230, 70, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 58px Impact, "Arial Black", sans-serif';
  ctx.fillStyle = 'rgba(230, 230, 235, 0.16)';
  ctx.fillText('KÄFIG', 0, 0);
  ctx.restore();
  ctx.restore();
  for (const [x, y] of [[640, FRONT_Y + 6]]) lightPool(ctx, x, y, 600, 30, '0,0,0', 0.3);
  for (const lx of LAMPS) lightPool(ctx, lx, 645, 320, 60, '255, 210, 150', 0.16);
  vignette(ctx, W, H, 0.45);
}

function garageFloor(ctx: CanvasRenderingContext2D): void {
  concrete(ctx, 0, 560, W, H - 560, { seed: 43, base: '#3a3a3d' });
  // Parkbuchten: weiße Linien in Perspektive, gelbe Linie hinten
  ctx.strokeStyle = 'rgba(235, 235, 225, 0.4)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let x = 140; x <= 1140; x += 250) {
    ctx.moveTo(x, BACK_Y - 30);
    ctx.lineTo(frontX(x), H);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(220, 180, 40, 0.5)';
  ctx.fillRect(0, 568, W, 5);
  // Ölflecken und Reifenspuren
  const r = rng(47);
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = `rgba(0,0,0,${(0.12 + r() * 0.18).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(100 + r() * 1080, 600 + r() * 100, 18 + r() * 40, 4 + r() * 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.2)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(300, 720);
  ctx.quadraticCurveTo(620, 610, 1000, 640);
  ctx.moveTo(330, 720);
  ctx.quadraticCurveTo(650, 630, 1040, 660);
  ctx.stroke();
  for (const lx of [260, 520, 780, 1040]) lightPool(ctx, lx, 640, 260, 55, '200, 220, 255', 0.12);
  vignette(ctx, W, H, 0.5);
}

function roofFloor(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#141619';
  ctx.fillRect(0, 560, W, H - 560);
  speckle(ctx, 0, 560, W, H - 560, 81, 1600, 0.08);
  // Pfützen spiegeln den Himmel und die Strahler
  const r = rng(83);
  for (let i = 0; i < 12; i++) {
    const x = 60 + r() * 1160;
    const y = 590 + r() * 115;
    const rx = 30 + r() * 90;
    ctx.fillStyle = 'rgba(70, 85, 115, 0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, rx * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(220, 230, 255, 0.12)';
    ctx.fillRect(x - rx * 0.5, y - 1, rx * 0.6, 1.5);
  }
  // Abfluss und Teerfugen
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 140; x <= 1140; x += 200) {
    ctx.moveTo(x, 565);
    ctx.lineTo(frontX(x), H);
  }
  ctx.stroke();
  for (const lx of [180, 1100]) lightPool(ctx, lx + (lx < 640 ? 200 : -200), 650, 320, 50, '220, 230, 255', 0.14);
  // nasser Glanz
  haze(ctx, 590, 720, W, '120, 140, 180', 0.08);
  vignette(ctx, W, H, 0.45);
}

function warehouseFloor(ctx: CanvasRenderingContext2D): void {
  concrete(ctx, 0, 560, W, H - 560, { seed: 93, base: '#2a2826' });
  // gesprühter Kreis: hier wird gekämpft
  const [l, rr] = bounds('warehouse');
  ctx.strokeStyle = 'rgba(235, 225, 200, 0.45)';
  ctx.lineWidth = 4;
  ctx.setLineDash([22, 10]);
  quad(ctx, l, rr);
  ctx.stroke();
  ctx.setLineDash([]);
  // Paletten und Pappe am Rand
  const r = rng(97);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = shade('#7a5a34', 0.4 + r() * 0.3);
    ctx.fillRect(r() * W, 600 + r() * 100, 40 + r() * 50, 6 + r() * 6);
  }
  for (const lx of LAMPS) lightPool(ctx, lx, 645, 320, 60, '255, 205, 140', 0.17);
  vignette(ctx, W, H, 0.5);
}

function shipFloor(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#25292b';
  ctx.fillRect(0, 560, W, H - 560);
  // Riffelblech: kurze Rillen
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.beginPath();
  for (let y = 566; y < H; y += 10) for (let x = (y % 20) / 2; x < W; x += 20) ctx.rect(x, y, 8, 2);
  ctx.fill();
  // Plattennähte in Perspektive
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 160; x <= 1120; x += 160) {
    ctx.moveTo(x, 562);
    ctx.lineTo(frontX(x), H);
  }
  for (const y of [600, 650]) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();
  // Warnlinie an den Bordwänden
  const [l, rr] = bounds('ship');
  for (const x of [l, rr]) {
    ctx.strokeStyle = 'rgba(210, 170, 40, 0.55)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x, 565);
    ctx.lineTo(frontX(x), H);
    ctx.stroke();
  }
  speckle(ctx, 0, 560, W, H - 560, 57, 900, 0.07);
  lightPool(ctx, 640, 640, 360, 60, '255, 90, 60', 0.08);
  vignette(ctx, W, H, 0.6);
}

/** Maler der Rückwand je Ort (null: wie im Ring). */
export function venueBackPainter(id: VenueId): ((ctx: CanvasRenderingContext2D) => void) | null {
  switch (id) {
    case 'garage': return garageBack;
    case 'roof': return roofBack;
    case 'warehouse': return warehouseBack;
    case 'ship': return shipBack;
    default: return null;
  }
}

/** Maler des Bodens je Ort (null: Ringmatte). */
export function venueFloorPainter(id: VenueId): ((ctx: CanvasRenderingContext2D) => void) | null {
  switch (id) {
    case 'cage': return cageFloor;
    case 'garage': return garageFloor;
    case 'roof': return roofFloor;
    case 'warehouse': return warehouseFloor;
    case 'ship': return shipFloor;
    default: return null;
  }
}

/** Absperrung vor der hinteren Menge: im Freien und im Schiff anders als Holzbohlen. */
export function drawBarrier(ctx: CanvasRenderingContext2D, id: VenueId): void {
  const color = id === 'roof' ? '#2a2a2c' : id === 'ship' ? '#3a3f42' : id === 'garage' ? '#4a4a4e' : '#2e2116';
  ctx.fillStyle = color;
  ctx.fillRect(0, 548, W, 14);
  ctx.fillStyle = id === 'ship' || id === 'garage' ? 'rgba(220, 230, 255, 0.1)' : 'rgba(255, 210, 150, 0.12)';
  ctx.fillRect(0, 548, W, 2);
  ctx.fillStyle = shade(color, 0.7);
  ctx.beginPath();
  for (let x = 40; x < W; x += 200) ctx.rect(x, 540, 10, 24);
  ctx.fill();
}

// ---------- Ränder: hinter und vor den Kämpfern ----------

/**
 * Maschendraht als Rautenmuster in einem Viereck: oben von (x0, yTop0) bis (x1, yTop1), unten von (x0, yBot0) bis (x1, yBot1).
 * Die Diagonalen laufen im Winkel von 45° (bezogen auf die linke Kante) und werden an den Seiten abgeschnitten.
 */
function mesh(ctx: CanvasRenderingContext2D, x0: number, x1: number, yTop0: number, yTop1: number, yBot0: number, yBot1: number, step: number): void {
  const width = Math.abs(x1 - x0) || 1;
  const d = (yBot0 - yTop0) / width;
  const du = step / width;
  const at = (u: number, s: number): [number, number] => {
    const top = yTop0 + (yTop1 - yTop0) * u;
    const bot = yBot0 + (yBot1 - yBot0) * u;
    return [x0 + (x1 - x0) * u, top + (bot - top) * s];
  };
  ctx.beginPath();
  for (let u = -d; u <= 1 + d; u += du) {
    for (const dir of [1, -1]) {
      // Linie u(s) = u + dir·d·s, s in 0..1, nur der Teil mit u(s) in 0..1
      const lo = dir > 0 ? (0 - u) / d : (u - 1) / d;
      const hi = dir > 0 ? (1 - u) / d : u / d;
      const s0 = Math.max(0, lo);
      const s1 = Math.min(1, hi);
      if (s1 <= s0) continue;
      const [ax, ay] = at(u + dir * d * s0, s0);
      const [bx, by] = at(u + dir * d * s1, s1);
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
    }
  }
  ctx.stroke();
}

const CAGE_H = 190;

function post(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, w: number, c: string): void {
  ctx.fillStyle = c;
  ctx.fillRect(x - w / 2, y - h, w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x - w / 2, y - h, 2, h);
}

function cageBack(ctx: CanvasRenderingContext2D): void {
  const [l, r] = [150, 1130];
  ctx.strokeStyle = 'rgba(170, 175, 180, 0.22)';
  ctx.lineWidth = 1;
  mesh(ctx, l, r, BACK_Y - CAGE_H, BACK_Y - CAGE_H, BACK_Y, BACK_Y, 14);
  mesh(ctx, l, frontX(l), BACK_Y - CAGE_H, FRONT_Y - CAGE_H * 1.15, BACK_Y, FRONT_Y, 14);
  mesh(ctx, r, frontX(r), BACK_Y - CAGE_H, FRONT_Y - CAGE_H * 1.15, BACK_Y, FRONT_Y, 14);
  ctx.strokeStyle = '#1b1b1d';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(l, BACK_Y - CAGE_H);
  ctx.lineTo(r, BACK_Y - CAGE_H);
  ctx.moveTo(l, BACK_Y - CAGE_H);
  ctx.lineTo(frontX(l), FRONT_Y - CAGE_H * 1.15);
  ctx.moveTo(r, BACK_Y - CAGE_H);
  ctx.lineTo(frontX(r), FRONT_Y - CAGE_H * 1.15);
  ctx.stroke();
  for (const x of [l, 640, r]) post(ctx, x, BACK_Y, CAGE_H, 10, '#202024');
  for (const x of [frontX(l), frontX(r)]) post(ctx, x, FRONT_Y, CAGE_H * 1.15, 13, '#18181b');
  // Polster unten an den Pfosten
  ctx.fillStyle = '#5a1414';
  for (const x of [frontX(l), frontX(r)]) ctx.fillRect(x - 9, FRONT_Y - 60, 18, 56);
}

function cageFront(ctx: CanvasRenderingContext2D): void {
  const [l, r] = [frontX(150), frontX(1130)];
  ctx.strokeStyle = 'rgba(170, 175, 180, 0.08)';
  ctx.lineWidth = 1;
  mesh(ctx, l, r, FRONT_Y - CAGE_H * 1.15, FRONT_Y - CAGE_H * 1.15, FRONT_Y, FRONT_Y, 20);
  ctx.strokeStyle = 'rgba(20, 20, 22, 0.45)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(l, FRONT_Y - CAGE_H * 1.15);
  ctx.lineTo(r, FRONT_Y - CAGE_H * 1.15);
  ctx.stroke();
}

/** Ein Auto von der Seite, Front zur Mitte; `dir` 1 = schaut nach rechts. */
function car(ctx: CanvasRenderingContext2D, x: number, y: number, dir: 1 | -1, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  lightPool(ctx, 0, 4, 140, 14, '0,0,0', 0.55);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-130, -18);
  ctx.lineTo(-128, -52);
  ctx.lineTo(-70, -58);
  ctx.lineTo(-40, -92);
  ctx.lineTo(40, -92);
  ctx.lineTo(78, -58);
  ctx.lineTo(126, -50);
  ctx.lineTo(132, -18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(150, 180, 210, 0.25)';
  ctx.beginPath();
  ctx.moveTo(-60, -60);
  ctx.lineTo(-36, -86);
  ctx.lineTo(36, -86);
  ctx.lineTo(66, -60);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(-126, -50, 252, 3);
  ctx.fillStyle = '#0c0c0c';
  for (const wx of [-80, 82]) {
    ctx.beginPath();
    ctx.arc(wx, -16, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#6b6b70';
  for (const wx of [-80, 82]) {
    ctx.beginPath();
    ctx.arc(wx, -16, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  // Scheinwerfer
  ctx.fillStyle = '#f4f0d8';
  ctx.fillRect(122, -46, 10, 8);
  ctx.restore();
}

function garageCars(ctx: CanvasRenderingContext2D): void {
  car(ctx, 10, 668, 1, '#5b1f22');
  car(ctx, 1270, 668, -1, '#23364f');
  lightPool(ctx, 210, 640, 120, 30, '250, 245, 210', 0.18);
  lightPool(ctx, 1070, 640, 120, 30, '250, 245, 210', 0.18);
}

/** Stehende Menge an den Seiten der Lagerhalle (bewegt sich, also nicht zwischengespeichert). */
function sideCrowd(ctx: CanvasRenderingContext2D, t: number, hype: number): void {
  const [l, r] = [VENUES.warehouse.left, VENUES.warehouse.right];
  const people: [number, number, number][] = [];
  for (let i = 0; i < 9; i++) {
    const depth = i % 3;
    const y = 640 + depth * 26;
    people.push([l - 26 - (i * 23) % 190 - depth * 12, y, i]);
    people.push([r + 26 + (i * 29) % 190 + depth * 12, y, i + 9]);
  }
  people.sort((a, b) => a[1] - b[1]);
  for (const [color, sel] of [['#1a1a1e', 0], ['#2a2026', 1]] as const) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [x, y, i] of people) {
      if (i % 2 !== sel) continue;
      const s = 0.9 + (y - 640) / 300;
      const bob = Math.sin(t * (0.1 + hype * 0.1) + i * 1.7) * (2 + hype * 4);
      const top = y - 175 * s + bob;
      ctx.moveTo(x - 22 * s, y);
      ctx.lineTo(x - 22 * s, top + 50 * s);
      ctx.quadraticCurveTo(x - 20 * s, top + 26 * s, x, top + 26 * s);
      ctx.quadraticCurveTo(x + 20 * s, top + 26 * s, x + 22 * s, top + 50 * s);
      ctx.lineTo(x + 22 * s, y);
      ctx.closePath();
      ctx.moveTo(x + 11 * s, top + 10 * s);
      ctx.ellipse(x, top + 10 * s, 11 * s, 13 * s, 0, 0, Math.PI * 2);
      // Arm nach vorn, als würde man schubsen
      const arm = (x < 640 ? 1 : -1) * (26 + 10 * Math.max(0, Math.sin(t * 0.07 + i))) * s;
      ctx.rect(Math.min(x, x + arm), top + 56 * s, Math.abs(arm), 9 * s);
    }
    ctx.fill();
  }
}

function shipHull(ctx: CanvasRenderingContext2D): void {
  const [l, r] = [VENUES.ship.left, VENUES.ship.right];
  for (const [edge, out] of [[l, -1], [r, 1]] as const) {
    const fx = frontX(edge);
    ctx.fillStyle = '#16191b';
    ctx.beginPath();
    ctx.moveTo(edge, BACK_Y);
    ctx.lineTo(edge + out * 40, 250);
    ctx.lineTo(out < 0 ? 0 : W, 250);
    ctx.lineTo(out < 0 ? 0 : W, H);
    ctx.lineTo(fx, H);
    ctx.lineTo(fx, FRONT_Y);
    ctx.closePath();
    ctx.fill();
    // Kante im roten Licht, Nietenreihe
    ctx.strokeStyle = 'rgba(255, 110, 80, 0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(edge, BACK_Y);
    ctx.lineTo(fx, FRONT_Y);
    ctx.stroke();
    ctx.fillStyle = 'rgba(200, 200, 200, 0.14)';
    ctx.beginPath();
    for (let y = 280; y < 560; y += 24) ctx.rect(edge + out * (40 - (y - 250) / 9) - 1, y, 3, 3);
    ctx.fill();
  }
}

/** Blinker beider Autos, wenn die Alarmanlage heult (`alarm` 1 → 0 über die Dauer des Alarms). */
function alarmLights(ctx: CanvasRenderingContext2D, alarm: number): void {
  if (alarm <= 0 || Math.floor(alarm * 12) % 2 !== 0) return;
  for (const [x, y] of [[138, 626], [6, 624], [1142, 626], [1274, 624]]) lightPool(ctx, x, y, 34, 20, '255, 160, 40', 0.75);
}

/** Was hinter den Kämpfern am Rand steht (Gitter, Autos, Menge, Bordwand); `alarm` 0..1 lässt die Autos blinken. */
export function drawVenueBack(ctx: CanvasRenderingContext2D, id: VenueId, t: number, hype = 0, alarm = 0): void {
  switch (id) {
    case 'cage':
      cachedLayer(ctx, 'venue-cage-back', 0, 380, W, H - 380, cageBack);
      return;
    case 'garage':
      cachedLayer(ctx, 'venue-garage-cars', 0, 540, W, H - 540, garageCars);
      alarmLights(ctx, alarm);
      return;
    case 'roof':
      for (const x of [140, 1140]) post(ctx, x, BACK_Y, 70, 6, '#3a3d42');
      for (const x of [frontX(140), frontX(1140)]) post(ctx, x, FRONT_Y, 80, 8, '#3a3d42');
      return;
    case 'warehouse':
      sideCrowd(ctx, t, hype);
      return;
    case 'ship':
      cachedLayer(ctx, 'venue-ship-hull', 0, 240, W, H - 240, shipHull);
      return;
    default:
  }
}

/** Was vor den Kämpfern liegt: vorderes Gitter, Regen, schwingende Lampe. */
export function drawVenueFront(ctx: CanvasRenderingContext2D, id: VenueId, t: number): void {
  if (id === 'cage') {
    cachedLayer(ctx, 'venue-cage-front', 0, 460, W, H - 460, cageFront);
    return;
  }
  if (id === 'roof') {
    // Regen: schräge Striche, die fallen; dazu Spritzer am Boden
    ctx.strokeStyle = RAIN;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 110; i++) {
      const x = ((i * 137.3 + t * 3.1) % (W + 80)) - 40;
      const y = ((i * 251.7 + t * 23) % (H + 60)) - 30;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 18);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(190, 205, 235, 0.25)';
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const x = (i * 211.9 + t * 7) % W;
      const y = 600 + ((i * 37) % 100);
      const k = ((t + i * 5) % 10) / 10;
      ctx.moveTo(x + 6 * k, y);
      ctx.ellipse(x, y, 6 * k, 1.6 * k, 0, 0, Math.PI * 2);
    }
    ctx.fill();
    return;
  }
  if (id === 'ship') {
    // Lampe an der Kette, schwingt mit dem Schiff
    const a = 0.12 * Math.sin((2 * Math.PI * t) / 420);
    const x = 640 + Math.sin(a) * 120;
    const y = 120 + Math.cos(a) * 120;
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(640, 0);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.moveTo(x - 18, y + 14);
    ctx.lineTo(x + 18, y + 14);
    ctx.lineTo(x + 8, y);
    ctx.lineTo(x - 8, y);
    ctx.closePath();
    ctx.fill();
    lightPool(ctx, x, y + 16, 22, 7, '255, 220, 170', 0.8);
  }
}

import { BUILDINGS, COL, DECOR, DISTRICTS, ROW1, ROW2, SOLIDS, STREETS, WORLD_H, WORLD_W, type Building, type HubEntry, type Rect } from '../town/map';
import { districtAt, type Facing } from '../town/walk';
import { shade } from './color';
import { VIEW_H, VIEW_W, box, disc, ellipse, glow, label, line, osc, poly, seeded, vgrad, vignette } from './gyms/common';
import { drawTownFigure, type TownLook } from './townFigure';

export interface Actor {
  x: number;
  y: number;
  look: TownLook;
  dir: Facing;
  phase: number;
  bubble?: string;
  /** Wer spricht (steht oben in der Sprechblase). */
  who?: string;
  /** Verdeckt ein Gebäude die Figur, wird sie blass darüber gezeichnet (für die eigene Figur). */
  ghost?: boolean;
}

export interface TownView {
  camX: number;
  camY: number;
  t: number;
  actors: Actor[];
  saturday: boolean;
  near: HubEntry | null;
  cat: { x: number; y: number };
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Kamera mittig auf (x, y), aber nie über den Rand der Stadt hinaus. */
export function clampCam(x: number, y: number): { camX: number; camY: number } {
  return { camX: clamp(x - VIEW_W / 2, 0, WORLD_W - VIEW_W), camY: clamp(y - VIEW_H / 2, 0, WORLD_H - VIEW_H) };
}

const meets = (a: Rect, v: Rect) => a.x < v.x + v.w && a.x + a.w > v.x && a.y < v.y + v.h && a.y + a.h > v.y;
function cut(a: Rect, v: Rect): Rect {
  const x = Math.max(a.x, v.x), y = Math.max(a.y, v.y);
  return { x, y, w: Math.min(a.x + a.w, v.x + v.w) - x, h: Math.min(a.y + a.h, v.y + v.h) - y };
}

const WATER = SOLIDS[0];

type SolidKind = 'container' | 'fountain' | 'stall' | 'fence' | 'pallet';
function solidKind(r: Rect): SolidKind {
  if (r.h <= 16 || r.w <= 16) return 'fence';
  const d = districtAt(r.x + r.w / 2, r.y + r.h / 2);
  if (d === 'hafen') return 'container';
  if (d === 'altstadt') return 'fountain';
  if (d === 'thaimarkt') return 'stall';
  if (d === 'industrie') return r.w >= 150 ? 'container' : 'pallet';
  return 'fence';
}
const SOLID_ITEMS = SOLIDS.filter((r) => r !== WATER).map((r, i) => ({ r, kind: solidKind(r), i }));
/** Wie weit ein Hindernis in der Zeichnung nach oben ragt. */
const SOLID_RISE: Record<SolidKind, number> = { container: 46, fountain: 30, stall: 70, fence: 50, pallet: 26 };
const DECOR_RISE: Record<string, number> = { lamp: 120, tree: 100, bench: 20, crate: 34, stall: 90, container: 50, fountain: 70, crane: 280, floodlight: 240, lights: 140 };

// ---------- Boden ----------

function groundTexture(ctx: CanvasRenderingContext2D, id: string, r: Rect): void {
  ctx.beginPath();
  if (id === 'altstadt') {
    // Kopfsteinpflaster: versetzte Reihen
    const ch = 22, cw = 30;
    for (let y = Math.floor(r.y / ch) * ch; y < r.y + r.h; y += ch) {
      ctx.moveTo(r.x, y);
      ctx.lineTo(r.x + r.w, y);
      const off = (y / ch) % 2 ? cw / 2 : 0;
      for (let x = Math.floor(r.x / cw) * cw + off; x < r.x + r.w; x += cw) {
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + ch);
      }
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  } else if (id === 'sportpark') {
    for (let x = Math.floor(r.x / 80) * 80; x < r.x + r.w; x += 160) box(ctx, x, r.y, 80, r.h, 'rgba(255,255,255,0.025)');
    ctx.strokeStyle = 'rgba(0,0,0,0)';
  } else {
    const g = id === 'thaimarkt' ? 48 : id === 'hafen' ? 96 : id === 'industrie' ? 128 : 64;
    for (let x = Math.floor(r.x / g) * g; x < r.x + r.w; x += g) {
      ctx.moveTo(x, r.y);
      ctx.lineTo(x, r.y + r.h);
    }
    for (let y = Math.floor(r.y / g) * g; y < r.y + r.h; y += g) {
      ctx.moveTo(r.x, y);
      ctx.lineTo(r.x + r.w, y);
    }
    ctx.strokeStyle = id === 'thaimarkt' ? 'rgba(90,40,20,0.35)' : 'rgba(0,0,0,0.28)';
  }
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawGround(ctx: CanvasRenderingContext2D, v: Rect, t: number): void {
  for (const d of DISTRICTS) {
    if (!meets(d.rect, v)) continue;
    const r = cut(d.rect, v);
    box(ctx, r.x, r.y, r.w, r.h, d.ground);
    groundTexture(ctx, d.id, r);
  }
  // Park im Wohnviertel und Sportplatz
  const park = { x: 1600, y: 840, w: 510, h: 490 };
  if (meets(park, v)) {
    ctx.fillStyle = '#1f3322';
    ctx.beginPath();
    ctx.roundRect(park.x, park.y, park.w, park.h, 40);
    ctx.fill();
    ctx.strokeStyle = '#4a4438';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(park.x, 1150);
    ctx.quadraticCurveTo(1860, 1040, park.x + park.w, 960);
    ctx.stroke();
  }
  const field = { x: 1540, y: 1610, w: 610, h: 470 };
  if (meets(field, v)) {
    box(ctx, field.x, field.y, field.w, field.h, '#22402a');
    ctx.strokeStyle = 'rgba(230,230,230,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(field.x + 30, field.y + 40, field.w - 60, field.h - 80, 150);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(190,80,60,0.5)';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.roundRect(field.x + 10, field.y + 20, field.w - 20, field.h - 40, 170);
    ctx.stroke();
  }
  // Wasser im Hafen
  if (meets(WATER, v)) {
    const r = cut(WATER, v);
    vgrad(ctx, r.x, r.y, r.w, r.h, [[0, '#071425'], [1, '#0d2238']]);
    ctx.strokeStyle = 'rgba(140,180,220,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let y = 20; y < WATER.h - 20; y += 26) {
      for (let x = Math.floor(r.x / 120) * 120; x < r.x + r.w; x += 120) {
        const ox = x + ((y * 7) % 60) + osc(t, 180, y + x * 0.01) * 14;
        ctx.moveTo(ox, y);
        ctx.lineTo(ox + 34, y);
      }
    }
    ctx.stroke();
    box(ctx, r.x, WATER.h - 10, r.w, 14, '#5b5750');
    box(ctx, r.x, WATER.h + 4, r.w, 4, '#2e2b28');
  }
  // Straßen
  for (const s of STREETS) {
    if (!meets(s, v)) continue;
    const r = cut(s, v);
    box(ctx, r.x, r.y, r.w, r.h, '#1c1c21');
  }
  ctx.strokeStyle = '#4a4850';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (const s of STREETS) {
    if (!meets(s, v)) continue;
    if (s.w > s.h) {
      ctx.moveTo(v.x, s.y);
      ctx.lineTo(v.x + v.w, s.y);
      ctx.moveTo(v.x, s.y + s.h);
      ctx.lineTo(v.x + v.w, s.y + s.h);
    } else {
      ctx.moveTo(s.x, v.y);
      ctx.lineTo(s.x, v.y + v.h);
      ctx.moveTo(s.x + s.w, v.y);
      ctx.lineTo(s.x + s.w, v.y + v.h);
    }
  }
  ctx.stroke();
  // Mittellinien und Zebrastreifen
  ctx.strokeStyle = 'rgba(230,220,180,0.35)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 30]);
  ctx.beginPath();
  for (const s of STREETS) {
    if (!meets(s, v)) continue;
    if (s.w > s.h) {
      ctx.moveTo(v.x - 60, s.y + s.h / 2);
      ctx.lineTo(v.x + v.w + 60, s.y + s.h / 2);
    } else {
      ctx.moveTo(s.x + s.w / 2, v.y - 60);
      ctx.lineTo(s.x + s.w / 2, v.y + v.h + 60);
    }
  }
  ctx.stroke();
  ctx.setLineDash([]);
  for (const cy of [ROW1, ROW2]) {
    const z = { x: COL - 150, y: cy - 70, w: 300, h: 140 };
    if (!meets(z, v)) continue;
    for (let k = 0; k < 6; k++) {
      box(ctx, COL - 140 + k * 12, cy - 60, 6, 120, 'rgba(230,230,230,0.22)');
      box(ctx, COL + 80 + k * 12, cy - 60, 6, 120, 'rgba(230,230,230,0.22)');
    }
  }
}

// ---------- Gebäude ----------

function sign(ctx: CanvasRenderingContext2D, b: Building, cx: number, y: number, t: number, saturday: boolean, near: boolean): void {
  const s = b.sign!;
  const flickers = (b.entry === 'underground' && !saturday) || b.entry === 'kickboxing';
  const flick = flickers && osc(t, 7, b.rect.x) > 0.97 ? 0.3 : 1;
  const bright = (b.entry === 'underground' && saturday) || near ? 1.25 : 1;
  const size = s.text.length > 14 ? 15 : 18;
  const w = Math.min(b.rect.w - 16, 24 + s.text.length * (size * 0.72));
  box(ctx, cx - w / 2, y, w, 30, '#0d0b0e');
  ctx.strokeStyle = s.color;
  ctx.globalAlpha = Math.min(1, 0.6 * flick * bright);
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - w / 2, y, w, 30);
  ctx.globalAlpha = 1;
  if (bright > 1) glow(ctx, cx, y + 15, w * 0.7, b.facade.light, 0.18);
  label(ctx, s.text, cx, y + 22, size, s.color, { glow: s.color, alpha: Math.min(1, (0.55 + 0.45 * flick) * bright) });
}

function windows(ctx: CanvasRenderingContext2D, b: Building, idx: number, t: number, top: number, bottom: number, avoid: number | null): void {
  const r = seeded(97 + idx * 31);
  const cols = Math.max(1, Math.floor((b.rect.w - 30) / 72));
  const gap = (b.rect.w - 30) / cols;
  for (let y = top; y + 26 <= bottom; y += 46) {
    for (let k = 0; k < cols; k++) {
      const wx = b.rect.x + 15 + k * gap + (gap - 36) / 2;
      const lit = r() > 0.35;
      if (avoid !== null && Math.abs(wx + 18 - avoid) < 70) continue;
      const on = lit && osc(t, 1400, idx * 7 + k + y) > -0.6;
      box(ctx, wx, y, 36, 26, on ? `rgba(${b.facade.light}, 0.42)` : '#121016');
      box(ctx, wx + 17, y, 2, 26, 'rgba(0,0,0,0.45)');
      box(ctx, wx - 2, y + 26, 40, 3, shade(b.facade.trim, 0.8));
    }
  }
}

function drawDoor(ctx: CanvasRenderingContext2D, b: Building, t: number, near: boolean): void {
  const d = b.door!;
  const f = b.facade;
  const dw = 64, dh = 92, dy = d.y - dh, x = d.x;
  glow(ctx, x, dy + dh / 2, near ? 150 : 100, f.light, near ? 0.38 : 0.2);
  if (b.entry === 'underground') {
    poly(ctx, [[x - 50, d.y], [x + 50, d.y], [x + 36, dy + 14], [x - 36, dy + 14]], '#0a0708');
    for (let s = 0; s < 5; s++) box(ctx, x - 38 + s * 2, dy + 22 + s * 14, 76 - s * 4, 3, '#2a1c1e');
    disc(ctx, x, dy + 4, 6, `rgba(229,57,53,${0.7 + 0.3 * osc(t, 50)})`);
    glow(ctx, x, dy + 4, 60, '229, 57, 53', 0.4);
    line(ctx, x - 58, dy + 8, x - 58, d.y, 3, '#4a4a4a');
    line(ctx, x + 58, dy + 8, x + 58, d.y, 3, '#4a4a4a');
  } else if (b.entry === 'home') {
    box(ctx, x - dw / 2 - 6, dy - 6, dw + 12, dh + 6, f.trim);
    box(ctx, x - dw / 2, dy, dw, dh, '#4e342e');
    vgrad(ctx, x - dw / 2 + 10, dy + 10, dw - 20, 46, [[0, `rgba(${f.light}, 0.7)`], [1, `rgba(${f.light}, 0.25)`]]);
    disc(ctx, x + dw / 2 - 10, dy + dh / 2 + 8, 3, '#ffcc80');
    box(ctx, x + dw / 2 + 12, dy + 26, 18, 38, '#cfd8dc');
    for (let k = 0; k < 4; k++) box(ctx, x + dw / 2 + 14, dy + 29 + k * 9, 12, 5, '#eceff1');
  } else {
    box(ctx, x - dw / 2 - 5, dy - 5, dw + 10, dh + 5, f.trim);
    box(ctx, x - dw / 2, dy, dw, dh, '#120f12');
    vgrad(ctx, x - dw / 2 + 6, dy + 6, dw - 12, dh - 6, [[0, `rgba(${f.light}, 0.5)`], [1, `rgba(${f.light}, 0.12)`]]);
    box(ctx, x - 1, dy, 2, dh, f.trim);
  }
  if (near) {
    ctx.strokeStyle = `rgba(${f.light}, ${0.6 + 0.3 * osc(t, 40)})`;
    ctx.lineWidth = 3;
    ctx.strokeRect(x - dw / 2 - 10, dy - 10, dw + 20, dh + 10);
  }
}

function drawBuilding(ctx: CanvasRenderingContext2D, b: Building, idx: number, t: number, saturday: boolean, near: boolean): void {
  const { x, y, w, h } = b.rect;
  const H = b.height;
  const fy = y + h, ft = fy - H;
  const f = b.facade;
  // Schatten nach rechts
  poly(ctx, [[x + w, ft + 16], [x + w + 22, ft + 30], [x + w + 22, fy + 8], [x + w, fy]], 'rgba(0,0,0,0.35)');
  // Dach (Grundfläche nach oben versetzt)
  box(ctx, x, y - H, w, h, shade(f.wall, 0.58));
  box(ctx, x, y - H, w, 6, shade(f.trim, 0.9));
  box(ctx, x, ft - 8, w, 8, f.trim);
  const r = seeded(11 + idx * 17);
  for (let k = 0; k < 3; k++) {
    const vx = x + 20 + r() * (w - 70), vy = y - H + 18 + r() * Math.max(10, h - 70);
    box(ctx, vx, vy, 34, 22, shade(f.wall, 0.75));
    box(ctx, vx, vy + 22, 34, 6, shade(f.wall, 0.45));
  }
  if (b.entry === 'home') box(ctx, x + w - 60, y - H - 30, 24, 50, shade(f.trim, 0.7));
  // Front
  vgrad(ctx, x, ft, w, H, [[0, f.wall], [1, shade(f.wall, 0.55)]]);
  box(ctx, x, ft, w, 5, f.trim);
  box(ctx, x, fy - 6, w, 6, shade(f.trim, 0.65));
  if (b.door) {
    windows(ctx, b, idx, t, ft + 14, fy - 134, null);
    windows(ctx, b, idx + 50, t, fy - 80, fy - 30, b.door.x);
    drawDoor(ctx, b, t, near);
    sign(ctx, b, b.door.x, fy - 130, t, saturday, near);
  } else if (b.sign) {
    // Kiosk: großes Schaufenster
    vgrad(ctx, x + 14, fy - 70, w - 28, 54, [[0, 'rgba(255,230,160,0.55)'], [1, 'rgba(255,200,120,0.2)']]);
    glow(ctx, x + w / 2, fy, 120, '255, 214, 150', 0.2);
    const cx = x + w / 2;
    box(ctx, cx - 50, fy - 104, 100, 26, '#0d0b0e');
    label(ctx, b.sign.text, cx, fy - 84, 17, b.sign.color, { glow: b.sign.color, alpha: 0.9 });
  } else {
    windows(ctx, b, idx, t, ft + 14, fy - 24, null);
  }
}

// ---------- Hindernisse und Deko ----------

const CONTAINER_COLORS = ['#7a2e22', '#1f4d6b', '#2e5d3a', '#8a6a1f', '#5a3a6e'];

function drawSolid(ctx: CanvasRenderingContext2D, r: Rect, kind: SolidKind, i: number, t: number): void {
  const rise = SOLID_RISE[kind];
  const fy = r.y + r.h;
  if (kind === 'container') {
    const c = CONTAINER_COLORS[i % CONTAINER_COLORS.length];
    box(ctx, r.x, r.y - rise, r.w, r.h, shade(c, 1.1));
    box(ctx, r.x, fy - rise, r.w, rise, shade(c, 0.75));
    for (let x = r.x + 6; x < r.x + r.w - 4; x += 10) box(ctx, x, fy - rise + 4, 3, rise - 8, shade(c, 0.55));
  } else if (kind === 'fountain') {
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    ellipse(ctx, cx, cy + 4, r.w / 2 + 10, r.h / 2 + 6, '#5f5a52');
    ellipse(ctx, cx, cy, r.w / 2 + 2, r.h / 2, '#123049');
    ellipse(ctx, cx, cy, r.w / 2 - 6 + osc(t, 60) * 2, r.h / 2 - 6, 'rgba(120,170,210,0.35)');
    box(ctx, cx - 6, cy - 42, 12, 42, '#7a746a');
    disc(ctx, cx, cy - 44, 10, '#8a847a');
  } else if (kind === 'stall') {
    box(ctx, r.x, fy - 38, r.w, 38, '#5d3a22');
    box(ctx, r.x, fy - 42, r.w, 6, '#7a5030');
    for (let k = 0; k < 7; k++) box(ctx, r.x - 8 + k * ((r.w + 16) / 7), r.y - rise, (r.w + 16) / 7, 26, k % 2 ? '#e8e0d0' : '#b3261e');
    box(ctx, r.x - 8, r.y - rise + 26, r.w + 16, 4, '#5a1410');
    line(ctx, r.x + 4, r.y - rise + 26, r.x + 4, fy - 40, 3, '#3a2a1a');
    line(ctx, r.x + r.w - 4, r.y - rise + 26, r.x + r.w - 4, fy - 40, 3, '#3a2a1a');
  } else if (kind === 'fence') {
    const horiz = r.w > r.h;
    if (horiz) {
      ctx.fillStyle = 'rgba(160,170,180,0.18)';
      ctx.fillRect(r.x, fy - rise, r.w, rise);
      for (let x = r.x; x <= r.x + r.w; x += 40) line(ctx, x, fy, x, fy - rise, 3, '#6b7178');
      line(ctx, r.x, fy - rise, r.x + r.w, fy - rise, 2, '#8a9096');
    } else {
      line(ctx, r.x + r.w / 2, r.y, r.x + r.w / 2, fy, 3, '#6b7178');
    }
  } else {
    for (let k = 0; k < 3; k++) {
      box(ctx, r.x, fy - 8 - k * 8, r.w, 6, '#8d6e4a');
      box(ctx, r.x, fy - 2 - k * 8, r.w, 2, '#4e3a26');
    }
    box(ctx, r.x, r.y - rise + 4, r.w, r.h - 4, '#7a5e3e');
  }
}

function drawDecor(ctx: CanvasRenderingContext2D, kind: string, x: number, y: number, t: number, i: number): void {
  switch (kind) {
    case 'lamp':
      ellipse(ctx, x, y, 8, 3, 'rgba(0,0,0,0.4)');
      line(ctx, x, y, x, y - 104, 5, '#2e2c33');
      line(ctx, x, y - 104, x + 18, y - 110, 4, '#2e2c33');
      box(ctx, x + 12, y - 112, 14, 8, '#3a3840');
      break;
    case 'tree':
      ellipse(ctx, x + 6, y, 30, 10, 'rgba(0,0,0,0.35)');
      box(ctx, x - 5, y - 34, 10, 34, '#3e2b1d');
      disc(ctx, x, y - 58, 30, '#1d3a22');
      disc(ctx, x - 14, y - 50, 20, '#22452a');
      disc(ctx, x + 12, y - 70, 18, '#28502f');
      break;
    case 'bench':
      box(ctx, x - 24, y - 16, 48, 5, '#6d4c30');
      box(ctx, x - 24, y - 9, 48, 5, '#5a3e27');
      box(ctx, x - 20, y - 4, 4, 4, '#2e2c33');
      box(ctx, x + 16, y - 4, 4, 4, '#2e2c33');
      break;
    case 'crate':
      box(ctx, x - 16, y - 34, 32, 14, '#9a7a50');
      box(ctx, x - 16, y - 20, 32, 20, '#7a5e3e');
      line(ctx, x - 16, y - 20, x + 16, y, 2, '#5a4428');
      break;
    case 'crane': {
      const blink = osc(t, 90, i) > 0.6;
      line(ctx, x - 30, y, x - 20, y - 250, 6, '#8a6a1f');
      line(ctx, x + 30, y, x + 20, y - 250, 6, '#8a6a1f');
      for (let k = 0; k < 5; k++) line(ctx, x - 28 + k * 2, y - 20 - k * 50, x + 28 - k * 2, y - 60 - k * 50, 2, '#6b5218');
      line(ctx, x - 70, y - 250, x + 160, y - 250, 8, '#a07c24');
      line(ctx, x + 140, y - 250, x + 140, y - 180 + osc(t, 400, i) * 10, 2, '#555');
      if (blink) disc(ctx, x + 160, y - 254, 4, '#ff5252');
      break;
    }
    case 'floodlight':
      line(ctx, x, y, x, y - 220, 6, '#5a5f66');
      box(ctx, x - 22, y - 236, 44, 18, '#3a3e44');
      break;
    case 'fountain':
      for (let k = 0; k < 8; k++) {
        const p = ((t * 0.9 + k * 12) % 60) / 60;
        const a = (k / 8) * Math.PI * 2;
        disc(ctx, x + Math.cos(a) * 26 * p, y - 90 + 50 * p * p + Math.sin(a) * 6 * p, 2.2, `rgba(170,210,240,${0.7 * (1 - p)})`);
      }
      break;
    case 'stall':
      for (let k = 0; k < 4; k++) {
        const p = ((t * 0.5 + k * 25) % 100) / 100;
        disc(ctx, x + osc(t + k * 30, 140) * 8 * p, y - 50 - p * 60, 8 + p * 12, `rgba(220,220,230,${0.14 * (1 - p)})`);
      }
      box(ctx, x - 14, y - 52, 28, 12, '#3a3a3a');
      break;
    default:
      break;
  }
}

function drawCat(ctx: CanvasRenderingContext2D, x: number, y: number, t: number): void {
  ellipse(ctx, x, y, 12, 3.5, 'rgba(0,0,0,0.35)');
  const sway = osc(t, 120) * 0.4;
  ctx.strokeStyle = '#141216';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 7, y - 4);
  ctx.quadraticCurveTo(x + 16, y - 8, x + 14 + sway * 8, y - 18);
  ctx.stroke();
  ellipse(ctx, x, y - 6, 9, 6, '#141216');
  disc(ctx, x - 6, y - 14, 5.5, '#141216');
  poly(ctx, [[x - 10, y - 17], [x - 9, y - 23], [x - 6, y - 18]], '#141216');
  poly(ctx, [[x - 5, y - 18], [x - 2, y - 23], [x - 1, y - 16]], '#141216');
  const open = osc(t, 300) > -0.9;
  if (open) {
    disc(ctx, x - 8, y - 14, 1.2, '#e6d84a');
    disc(ctx, x - 4.5, y - 14, 1.2, '#e6d84a');
  }
}

function wrapLines(s: string, max = 30): string[] {
  const out: string[] = [];
  let cur = '';
  for (const w of s.split(' ')) {
    if (cur && (cur + ' ' + w).length > max) {
      out.push(cur);
      cur = w;
    } else cur = cur ? `${cur} ${w}` : w;
  }
  if (cur) out.push(cur);
  return out;
}

function drawBubble(ctx: CanvasRenderingContext2D, x: number, y: number, s: string, who?: string): void {
  const lines = wrapLines(s);
  ctx.font = '15px system-ui, sans-serif';
  const head = who ? 18 : 0;
  const w = Math.max(60, ...lines.map((l) => ctx.measureText(l).width)) + 24;
  const h = lines.length * 19 + 14 + head;
  const top = y - 66 - h;
  ctx.fillStyle = 'rgba(245,242,235,0.95)';
  ctx.beginPath();
  ctx.roundRect(x - w / 2, top, w, h, 10);
  ctx.fill();
  poly(ctx, [[x - 8, top + h - 1], [x + 8, top + h - 1], [x, top + h + 10]], 'rgba(245,242,235,0.95)');
  ctx.textAlign = 'center';
  if (who) {
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = '#b71c1c';
    ctx.fillText(who, x, top + 19);
    ctx.font = '15px system-ui, sans-serif';
  }
  ctx.fillStyle = '#1a1a1a';
  lines.forEach((l, k) => ctx.fillText(l, x, top + 22 + head + k * 19));
}

// ---------- Lichter ----------

function drawLights(ctx: CanvasRenderingContext2D, v: Rect, t: number): void {
  for (const [i, d] of DECOR.entries()) {
    const bb = { x: d.x - 200, y: d.y - (DECOR_RISE[d.kind] ?? 60) - 40, w: 400, h: (DECOR_RISE[d.kind] ?? 60) + 80 };
    if (!meets(bb, v)) continue;
    if (d.kind === 'lamp') {
      disc(ctx, d.x + 19, d.y - 103, 5, '#ffe8b0');
      glow(ctx, d.x + 19, d.y - 100, 70, '255, 220, 150', 0.3);
    } else if (d.kind === 'floodlight') {
      disc(ctx, d.x, d.y - 227, 7, '#f4f8ff');
      glow(ctx, d.x, d.y - 227, 110, '220, 235, 255', 0.3);
    } else if (d.kind === 'lights') {
      ctx.strokeStyle = '#2a2420';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(d.x - 180, d.y - 120);
      ctx.quadraticCurveTo(d.x, d.y - 80, d.x + 180, d.y - 120);
      ctx.stroke();
      const cols = ['255, 82, 82', '255, 214, 0', '105, 240, 174', '64, 196, 255'];
      for (let k = 0; k <= 12; k++) {
        const f = k / 12;
        const bx = d.x - 180 + 360 * f;
        const by = d.y - 120 + 40 * 4 * f * (1 - f) * 0.5;
        const on = osc(t, 50, k + i) > -0.5;
        disc(ctx, bx, by + 3, 3.5, `rgba(${cols[k % 4]}, ${on ? 0.95 : 0.35})`);
      }
    } else if (d.kind === 'stall') {
      glow(ctx, d.x, d.y - 80, 70, '255, 170, 90', 0.25);
    }
  }
}

// ---------- Stadt ----------

/** Steht jemand bei (x, y) hinter einem Gebäude, das ihn in der Zeichnung verdeckt? */
function hidden(x: number, y: number): boolean {
  return BUILDINGS.some((b) => b.rect.y + b.rect.h > y && x > b.rect.x - 6 && x < b.rect.x + b.rect.w + 6 && y - 30 > b.rect.y - b.height);
}

export function drawTown(ctx: CanvasRenderingContext2D, view: TownView): void {
  const { camX, camY, t } = view;
  box(ctx, 0, 0, VIEW_W, VIEW_H, '#16161b');
  const v: Rect = { x: camX, y: camY, w: VIEW_W, h: VIEW_H };
  const visible = meets({ x: 0, y: 0, w: WORLD_W, h: WORLD_H }, v);
  ctx.save();
  ctx.translate(-camX, -camY);
  if (visible) {
    drawGround(ctx, v, t);
    // Lichtpfützen vor Laternen und Türen
    for (const d of DECOR) {
      if (d.kind !== 'lamp') continue;
      if (!meets({ x: d.x - 80, y: d.y - 40, w: 160, h: 80 }, v)) continue;
      glow(ctx, d.x + 19, d.y + 6, 80, '255, 220, 150', 0.12);
    }
    if (view.saturday) glow(ctx, 3310, 1930, 260, '229, 57, 53', 0.16);
  }

  const items: { y: number; draw: () => void }[] = [];
  BUILDINGS.forEach((b, i) => {
    const bb = { x: b.rect.x - 10, y: b.rect.y - b.height - 40, w: b.rect.w + 40, h: b.rect.h + b.height + 50 };
    if (meets(bb, v)) items.push({ y: b.rect.y + b.rect.h, draw: () => drawBuilding(ctx, b, i, t, view.saturday, view.near === b.entry && !!b.entry) });
  });
  for (const s of SOLID_ITEMS) {
    const rise = SOLID_RISE[s.kind];
    if (meets({ x: s.r.x - 10, y: s.r.y - rise - 20, w: s.r.w + 20, h: s.r.h + rise + 30 }, v)) {
      items.push({ y: s.r.y + s.r.h, draw: () => drawSolid(ctx, s.r, s.kind, s.i, t) });
    }
  }
  DECOR.forEach((d, i) => {
    const rise = DECOR_RISE[d.kind] ?? 60;
    if (d.kind === 'lights') return;
    if (meets({ x: d.x - 80, y: d.y - rise - 20, w: 260, h: rise + 40 }, v)) items.push({ y: d.y + 0.5, draw: () => drawDecor(ctx, d.kind, d.x, d.y, t, i) });
  });
  for (const a of view.actors) {
    if (meets({ x: a.x - 30, y: a.y - 70, w: 60, h: 80 }, v)) items.push({ y: a.y, draw: () => drawTownFigure(ctx, a.look, a.x, a.y, a.dir, a.phase, t) });
  }
  const cat = view.cat;
  if (meets({ x: cat.x - 30, y: cat.y - 30, w: 60, h: 40 }, v)) items.push({ y: cat.y, draw: () => drawCat(ctx, cat.x, cat.y, t) });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();

  for (const a of view.actors) {
    if (!a.ghost || !hidden(a.x, a.y)) continue;
    ctx.save();
    ctx.globalAlpha = 0.45;
    drawTownFigure(ctx, a.look, a.x, a.y, a.dir, a.phase, t);
    ctx.restore();
  }
  if (visible) drawLights(ctx, v, t);
  for (const a of view.actors) {
    if (a.bubble && meets({ x: a.x - 200, y: a.y - 200, w: 400, h: 210 }, v)) drawBubble(ctx, a.x, a.y, a.bubble, a.who);
  }
  ctx.restore();
  if (visible) vignette(ctx, 0.45);
}

// ---------- Karten ----------

export const MINI_MAP: Rect = { x: VIEW_W - 236, y: 16, w: 220, h: 124 };

function arrow(ctx: CanvasRenderingContext2D, x: number, y: number, dir: Facing, s: number): void {
  const a = dir === 'right' ? 0 : dir === 'down' ? Math.PI / 2 : dir === 'left' ? Math.PI : -Math.PI / 2;
  const p = (r: number, d: number): [number, number] => [x + Math.cos(a + d) * r * s, y + Math.sin(a + d) * r * s];
  poly(ctx, [p(8, 0), p(6, 2.5), p(2, Math.PI), p(6, -2.5)], '#ffffff', '#000000', 1.5);
}

function drawMap(ctx: CanvasRenderingContext2D, r: Rect, px: number, py: number, dir: Facing, big: boolean): void {
  const sx = r.w / WORLD_W, sy = r.h / WORLD_H;
  const X = (x: number) => r.x + x * sx, Y = (y: number) => r.y + y * sy;
  box(ctx, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 'rgba(8,8,12,0.88)');
  for (const d of DISTRICTS) box(ctx, X(d.rect.x), Y(d.rect.y), d.rect.w * sx, d.rect.h * sy, shade(d.ground, 1.25));
  box(ctx, X(WATER.x), Y(WATER.y), WATER.w * sx, WATER.h * sy, '#173a5c');
  for (const s of STREETS) box(ctx, X(s.x), Y(s.y), s.w * sx, s.h * sy, '#55555f');
  for (const b of BUILDINGS) box(ctx, X(b.rect.x), Y(b.rect.y), b.rect.w * sx, b.rect.h * sy, b.entry ? shade(b.facade.wall, 1.35) : '#3c3a40');
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(r.x - 4, r.y - 4, r.w + 8, r.h + 8);
  if (big) {
    for (const d of DISTRICTS) label(ctx, d.name, X(d.rect.x + d.rect.w / 2), Y(d.rect.y) + 30, 20, 'rgba(255,255,255,0.55)');
  }
  for (const b of BUILDINGS) {
    if (!b.door) continue;
    disc(ctx, X(b.door.x), Y(b.door.y), big ? 7 : 3, `rgb(${b.facade.light})`);
    if (big) label(ctx, b.sign!.text, X(b.door.x), Y(b.door.y) + 28, b.sign!.text.length > 14 ? 14 : 16, b.sign!.color);
  }
  arrow(ctx, X(px), Y(py), dir, big ? 1.8 : 1);
  if (big) label(ctx, 'DU', X(px), Y(py) - 18, 16, '#ffffff');
}

export function drawMiniMap(ctx: CanvasRenderingContext2D, px: number, py: number, dir: Facing): void {
  drawMap(ctx, MINI_MAP, px, py, dir, false);
}

export function drawBigMap(ctx: CanvasRenderingContext2D, px: number, py: number, dir: Facing): void {
  box(ctx, 0, 0, VIEW_W, VIEW_H, 'rgba(0,0,0,0.72)');
  const w = 1088, h = (w * WORLD_H) / WORLD_W;
  label(ctx, 'STADTPLAN', VIEW_W / 2, 34, 26, '#ffffff');
  drawMap(ctx, { x: (VIEW_W - w) / 2, y: 50, w, h }, px, py, dir, true);
}

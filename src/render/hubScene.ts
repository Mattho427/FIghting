import { GYMS } from '../gyms/data';
import { STYLE_ORDER } from '../sim/styles';
import type { StyleId } from '../sim/types';
import { VIEW_H, VIEW_W, box, disc, glow, label, line, osc, poly, seeded, vgrad } from './gyms/common';

export type HubEntry = StyleId | 'underground' | 'home';
export const HUB_ENTRIES: HubEntry[] = [...STYLE_ORDER, 'underground', 'home'];
/** Abstand der Türen in der Straße. */
export const DOOR_GAP = 300;
export const STREET_Y = 600;

export function doorX(i: number): number {
  return 260 + i * DOOR_GAP;
}

export function streetWidth(): number {
  return doorX(HUB_ENTRIES.length - 1) + 260;
}

const FACADE: Record<HubEntry, { wall: string; trim: string; light: string }> = {
  boxing: { wall: '#3b2a22', trim: '#6d4c41', light: '255, 196, 110' },
  kickboxing: { wall: '#262c34', trim: '#455a64', light: '255, 64, 129' },
  muaythai: { wall: '#4a3524', trim: '#8d6340', light: '255, 150, 80' },
  wrestling: { wall: '#4a4f58', trim: '#78808a', light: '150, 200, 255' },
  judo: { wall: '#3a2a1e', trim: '#5d4030', light: '255, 220, 160' },
  bjj: { wall: '#3d4448', trim: '#66bb6a', light: '170, 240, 170' },
  karate: { wall: '#4b3d30', trim: '#8d6e4a', light: '255, 120, 110' },
  underground: { wall: '#1a1416', trim: '#3a1f22', light: '229, 57, 53' },
  home: { wall: '#3a3431', trim: '#6d5f57', light: '255, 214, 150' },
};

const STARS = (() => {
  const r = seeded(404);
  return Array.from({ length: 70 }, () => ({ x: r() * 3200, y: r() * 200, s: 0.5 + r() * 1.3, p: r() * 100 }));
})();
const SKYLINE = (() => {
  const r = seeded(17);
  const out: { x: number; w: number; h: number; lit: number[] }[] = [];
  for (let x = -100; x < 3400; ) {
    const w = 60 + r() * 110;
    out.push({ x, w, h: 120 + r() * 190, lit: Array.from({ length: 10 }, () => r()) });
    x += w + 6;
  }
  return out;
})();

function sign(ctx: CanvasRenderingContext2D, e: HubEntry, x: number, t: number, i: number): void {
  const text = e === 'underground' ? 'UNDERGROUND' : e === 'home' ? 'ZUHAUSE' : GYMS[e].sign.text;
  const color = e === 'underground' ? '#e53935' : e === 'home' ? '#ffcc80' : GYMS[e].sign.color;
  const flick = e === 'underground' || e === 'kickboxing' ? (osc(t, 7, i) > 0.97 ? 0.3 : 1) : 1;
  const w = Math.min(250, 24 + text.length * 14);
  box(ctx, x - w / 2, 196, w, 44, '#0d0b0e');
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.6 * flick;
  ctx.lineWidth = 2;
  ctx.strokeRect(x - w / 2, 196, w, 44);
  ctx.globalAlpha = 1;
  label(ctx, text, x, 227, text.length > 14 ? 17 : 21, color, { glow: color, alpha: 0.55 + 0.45 * flick });
}

function facade(ctx: CanvasRenderingContext2D, e: HubEntry, x: number, t: number, i: number, selected: boolean): void {
  const f = FACADE[e];
  const w = DOOR_GAP - 20;
  const top = e === 'underground' ? 250 : 120 + (i % 3) * 22;
  vgrad(ctx, x - w / 2, top, w, STREET_Y - top, [[0, f.wall], [1, '#141114']]);
  box(ctx, x - w / 2, top, w, 8, f.trim);
  // Fenster oben
  if (e !== 'underground') {
    for (let k = 0; k < 3; k++) {
      const wx = x - w / 2 + 26 + k * ((w - 52) / 3);
      const lit = osc(t, 900, i * 3 + k) > -0.3;
      box(ctx, wx, top + 26, (w - 52) / 3 - 14, 40, lit ? `rgba(${f.light}, 0.35)` : '#121016');
      box(ctx, wx + ((w - 52) / 3 - 14) / 2 - 1, top + 26, 2, 40, 'rgba(0,0,0,0.4)');
    }
  }
  // Tür mit Licht
  const dw = 96;
  const dh = 150;
  const dy = STREET_Y - dh;
  glow(ctx, x, dy + dh / 2, selected ? 190 : 130, f.light, selected ? 0.36 : 0.18);
  if (e === 'underground') {
    // Treppe nach unten mit roter Lampe
    poly(ctx, [[x - 70, STREET_Y], [x + 70, STREET_Y], [x + 50, dy + 20], [x - 50, dy + 20]], '#0a0708');
    for (let s = 0; s < 6; s++) box(ctx, x - 54 + s * 2, dy + 30 + s * 20, 108 - s * 4, 4, '#2a1c1e');
    disc(ctx, x, dy, 7, `rgba(229,57,53,${0.7 + 0.3 * osc(t, 50)})`);
    glow(ctx, x, dy, 70, '229, 57, 53', 0.4);
    line(ctx, x - 80, dy + 10, x - 80, STREET_Y, 4, '#4a4a4a');
    line(ctx, x + 80, dy + 10, x + 80, STREET_Y, 4, '#4a4a4a');
  } else if (e === 'home') {
    // Hauseingang: Holztür mit Glaseinsatz, Klingelschilder, Briefkästen, warmes Treppenhauslicht
    box(ctx, x - dw / 2 - 8, dy - 8, dw + 16, dh + 8, f.trim);
    box(ctx, x - dw / 2, dy, dw, dh, '#4e342e');
    vgrad(ctx, x - dw / 2 + 14, dy + 14, dw - 28, 70, [[0, `rgba(${f.light}, 0.7)`], [1, `rgba(${f.light}, 0.25)`]]);
    line(ctx, x, dy + 14, x, dy + 84, 2, '#4e342e');
    box(ctx, x - dw / 2 + 12, dy + 96, dw - 24, 6, '#3e2723');
    disc(ctx, x + dw / 2 - 14, dy + dh / 2 + 10, 3.5, '#ffcc80');
    box(ctx, x + dw / 2 + 14, dy + 40, 26, 54, '#cfd8dc');
    for (let k = 0; k < 5; k++) {
      box(ctx, x + dw / 2 + 17, dy + 44 + k * 10, 14, 6, '#eceff1');
      disc(ctx, x + dw / 2 + 35, dy + 47 + k * 10, 2, '#455a64');
    }
    box(ctx, x - dw / 2 - 44, dy + 60, 32, 40, '#455a64');
    box(ctx, x - dw / 2 - 40, dy + 66, 24, 4, '#263238');
    glow(ctx, x, dy - 14, 60, f.light, 0.5);
    disc(ctx, x, dy - 14, 6, `rgba(${f.light}, 0.95)`);
  } else {
    box(ctx, x - dw / 2 - 6, dy - 6, dw + 12, dh + 6, f.trim);
    box(ctx, x - dw / 2, dy, dw, dh, '#120f12');
    vgrad(ctx, x - dw / 2 + 8, dy + 8, dw - 16, dh - 8, [[0, `rgba(${f.light}, 0.5)`], [1, `rgba(${f.light}, 0.12)`]]);
    box(ctx, x - 1, dy, 2, dh, f.trim);
    disc(ctx, x + 10, dy + dh / 2 + 6, 3, '#d7ccc8');
  }
  sign(ctx, e, x, t, i);
}

/** Das Viertel bei Nacht: Skyline, Straßenlaternen, sieben Gym-Eingänge, Underground und Zuhause. camX = linker Bildrand in der Straße. */
export function drawHubScene(ctx: CanvasRenderingContext2D, t: number, camX: number, selected: number): void {
  vgrad(ctx, 0, 0, VIEW_W, 420, [[0, '#06070f'], [0.6, '#151a33'], [1, '#2a2340']]);
  for (const s of STARS) {
    const x = (((s.x - camX * 0.1) % 3200) + 3200) % 3200;
    if (x < VIEW_W) disc(ctx, x, s.y, s.s, `rgba(255,255,255,${0.35 + 0.35 * osc(t, 120, s.p)})`);
  }
  disc(ctx, 1040 - camX * 0.05, 90, 34, '#f4efe0');
  glow(ctx, 1040 - camX * 0.05, 90, 140, '230, 230, 255', 0.18);
  // Skyline (Parallaxe)
  for (const b of SKYLINE) {
    const x = b.x - camX * 0.35;
    if (x > VIEW_W || x + b.w < 0) continue;
    box(ctx, x, 420 - b.h, b.w, b.h, '#11121c');
    for (let k = 0; k < b.lit.length; k++) {
      if (b.lit[k] < 0.65) continue;
      box(ctx, x + 8 + (k % 3) * (b.w / 3.4), 420 - b.h + 14 + Math.floor(k / 3) * 24, 7, 10, 'rgba(255,214,140,0.4)');
    }
  }
  vgrad(ctx, 0, 330, VIEW_W, 100, [[0, 'rgba(42,35,64,0)'], [1, 'rgba(42,35,64,0.8)']]);
  // Dunkle Gasse hinter den Häusern: füllt das Bild auch links vom ersten und rechts vom letzten Haus
  vgrad(ctx, 0, 420, VIEW_W, STREET_Y - 420, [[0, '#14121c'], [1, '#0a090d']]);

  ctx.save();
  ctx.translate(-camX, 0);
  HUB_ENTRIES.forEach((e, i) => {
    const x = doorX(i);
    if (x + DOOR_GAP < camX || x - DOOR_GAP > camX + VIEW_W) return;
    facade(ctx, e, x, t, i, i === selected);
  });
  // Straße: Gehweg, Bordstein, Asphalt mit Pfützen und Spiegelungen
  box(ctx, camX - 10, STREET_Y, VIEW_W + 20, 30, '#2b2a30');
  box(ctx, camX - 10, STREET_Y + 30, VIEW_W + 20, 6, '#4a4850');
  vgrad(ctx, camX - 10, STREET_Y + 36, VIEW_W + 20, VIEW_H - STREET_Y - 36, [[0, '#17161b'], [1, '#0b0a0d']]);
  HUB_ENTRIES.forEach((e, i) => {
    const x = doorX(i);
    if (x + DOOR_GAP < camX || x - DOOR_GAP > camX + VIEW_W) return;
    const c = e === 'underground' ? '#e53935' : e === 'home' ? '#ffcc80' : GYMS[e].sign.color;
    ctx.globalAlpha = 0.18 + 0.05 * osc(t, 80, i);
    box(ctx, x - 60, STREET_Y + 50, 120, 6, c);
    box(ctx, x - 40, STREET_Y + 64, 80, 4, c);
    ctx.globalAlpha = 1;
    // Laterne zwischen den Häusern
    const lx = x + DOOR_GAP / 2;
    line(ctx, lx, STREET_Y + 10, lx, 300, 6, '#2e2c33');
    line(ctx, lx, 300, lx - 26, 292, 4, '#2e2c33');
    disc(ctx, lx - 28, 298, 7, '#ffe8b0');
    glow(ctx, lx - 28, 300, 120, '255, 220, 150', 0.22);
  });
  // Dampf aus dem Gully
  const gx = doorX(7) - 150;
  for (let k = 0; k < 6; k++) {
    const p = ((t * 0.6 + k * 30) % 180) / 180;
    disc(ctx, gx + osc(t + k * 40, 160) * 18 * p, STREET_Y + 60 - p * 150, 16 + p * 30, `rgba(200,200,220,${0.12 * (1 - p)})`);
  }
  box(ctx, gx - 30, STREET_Y + 56, 60, 8, '#232228');
  ctx.restore();
}

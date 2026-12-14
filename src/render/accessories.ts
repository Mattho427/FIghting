import { shade } from './color';
import type { FigureLook } from './figure';
import { BONES, type Joints, type Vec } from './skeleton';

/** Zubehör für Trainer und Statisten. Kämpfer tragen nie Pratzen. */
export type Accessory =
  | 'flatCap'
  | 'towel'
  | 'headband'
  | 'whistle'
  | 'pads'
  | 'thaiPads'
  | 'bald'
  | 'greyHair'
  | 'beard'
  | 'ponytail'
  | 'glasses'
  | 'tattooArm'
  | 'tattooChest'
  | 'scar';

export const ACCESSORIES: Accessory[] = [
  'flatCap', 'towel', 'headband', 'whistle', 'pads', 'thaiPads', 'bald', 'greyHair', 'beard', 'ponytail', 'glasses',
  'tattooArm', 'tattooChest', 'scar',
];

/** Zubehör, das Kämpfer tragen dürfen (keine Pratzen, kein Werkzeug der Trainer). */
export const FIGHTER_ACCESSORIES: Accessory[] = ['bald', 'greyHair', 'beard', 'ponytail', 'headband', 'tattooArm', 'tattooChest', 'scar'];

/**
 * Ebenen: 'back' nach dem hinteren Arm (hintere Pratze, Zopf hinter dem Kopf),
 * 'body' nach dem Kopf (Kopf- und Rumpf-Zubehör), 'front' nach dem vorderen Arm (vordere Pratze).
 */
export type AccessoryLayer = 'back' | 'body' | 'front';

const GREY_HAIR = '#c9c9c9';

export function hasAccessory(look: FigureLook, a: Accessory): boolean {
  return look.accessories?.includes(a) ?? false;
}

export function hairColor(look: FigureLook): string {
  return hasAccessory(look, 'greyHair') ? GREY_HAIR : look.outfit.hair;
}

function add(p: Vec, ...vs: [Vec, number][]): Vec {
  let x = p.x;
  let y = p.y;
  for (const [v, k] of vs) {
    x += v.x * k;
    y += v.y * k;
  }
  return { x, y };
}

function lerp(a: Vec, b: Vec, t: number): Vec {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function line(ctx: CanvasRenderingContext2D, a: Vec, b: Vec, w: number, color: string, cap: CanvasLineCap = 'round'): void {
  ctx.lineCap = cap;
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function outlined(ctx: CanvasRenderingContext2D, a: Vec, b: Vec, w: number, fill: string, edge: string, cap: CanvasLineCap = 'round'): void {
  line(ctx, a, b, w + 4, edge, cap);
  line(ctx, a, b, w, fill, cap);
}

function disc(ctx: CanvasRenderingContext2D, p: Vec, r: number, fill: string, edge?: string): void {
  if (edge) {
    ctx.fillStyle = edge;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Kopf-Koordinaten wie in drawHead: up = Scheitel, fwd = Blickrichtung. */
interface HeadFrame {
  c: Vec;
  r: number;
  up: Vec;
  fwd: Vec;
  down: Vec;
  back: Vec;
  aUp: number;
  aFace: number;
  m: 1 | -1;
}

function headFrame(j: Joints): HeadFrame {
  const aUp = (j.headAngle * Math.PI) / 180;
  const aFace = j.mirror === 1 ? aUp + Math.PI / 2 : aUp - Math.PI / 2;
  const up = { x: Math.cos(aUp), y: Math.sin(aUp) };
  const fwd = { x: Math.cos(aFace), y: Math.sin(aFace) };
  return { c: j.head, r: BONES.headR, up, fwd, down: { x: -up.x, y: -up.y }, back: { x: -fwd.x, y: -fwd.y }, aUp, aFace, m: j.mirror };
}

// ---------------------------------------------------------------- Pratzen

function fistOf(j: Joints, near: boolean): { elbow: Vec; hand: Vec } {
  return near ? { elbow: j.elbowN, hand: j.handN } : { elbow: j.elbowF, hand: j.handF };
}

/** Boxpratze: runde Lederscheibe an der Hand, Zielpunkt nach vorn. */
function mitt(ctx: CanvasRenderingContext2D, j: Joints, near: boolean): void {
  const { elbow, hand } = fistOf(j, near);
  const f = near ? 1 : 0.72;
  const at = lerp(elbow, hand, 1.16);
  disc(ctx, at, 12.5, shade('#3a3a3a', f), '#111111');
  disc(ctx, add(at, [{ x: j.mirror, y: 0 }, 3]), 6.5, shade('#f2f2f2', f));
  disc(ctx, add(at, [{ x: j.mirror, y: 0 }, 3.6]), 3.4, shade('#d32f2f', f));
}

/** Thai-Pad: dickes Polster entlang des Unterarms, mit Griff. */
function thaiPad(ctx: CanvasRenderingContext2D, j: Joints, near: boolean): void {
  const { elbow, hand } = fistOf(j, near);
  const f = near ? 1 : 0.72;
  const a = lerp(elbow, hand, 0.05);
  const b = lerp(elbow, hand, 1.28);
  outlined(ctx, a, b, 19, shade('#c62828', f), '#4a0b0b', 'butt');
  line(ctx, lerp(a, b, 0.1), lerp(a, b, 0.9), 4, shade('#ef9a9a', f), 'butt');
  line(ctx, lerp(a, b, 0.48), lerp(a, b, 0.56), 21, shade('#212121', f), 'butt');
}

// ---------------------------------------------------------------- Kopf

function ponytail(ctx: CanvasRenderingContext2D, h: HeadFrame, look: FigureLook): void {
  const col = hairColor(look);
  const start = add(h.c, [h.back, h.r - 2], [h.up, 4]);
  // schwingt am Gummi (Pendel aus dem Bild-Zustand): Mitte halb, Ende ganz
  const swing = look.state?.swing?.hair ?? 0;
  const mid = swingAround(start, add(start, [h.back, 9], [h.down, 7]), swing * 0.6);
  const end = swingAround(mid, add(mid, [h.back, 3], [h.down, 13]), swing);
  outlined(ctx, start, mid, 9, col, shade(col, 0.55));
  outlined(ctx, mid, end, 6, col, shade(col, 0.55));
  disc(ctx, start, 3.5, look.colors.accent);
}

/** Punkt `p` um `pivot` drehen: positiver Winkel schwingt ein hängendes Ende nach rechts (Bildschirm). */
function swingAround(pivot: Vec, p: Vec, angle: number): Vec {
  if (angle === 0) return p;
  const c = Math.cos(-angle);
  const s = Math.sin(-angle);
  const dx = p.x - pivot.x;
  const dy = p.y - pivot.y;
  return { x: pivot.x + dx * c - dy * s, y: pivot.y + dx * s + dy * c };
}

/** Haarkranz bei Glatze (nur hinten, Höhe Ohr). */
function fringe(ctx: CanvasRenderingContext2D, h: HeadFrame, look: FigureLook): void {
  const aBack = h.aFace + Math.PI;
  ctx.strokeStyle = hairColor(look);
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(h.c.x, h.c.y, h.r - 1, aBack - 0.55 * h.m, aBack + 0.75 * h.m, h.m === -1);
  ctx.stroke();
}

function sideburn(ctx: CanvasRenderingContext2D, h: HeadFrame): void {
  line(ctx, add(h.c, [h.fwd, 3], [h.up, 3]), add(h.c, [h.fwd, 3.5], [h.down, 4]), 3, GREY_HAIR);
}

function beard(ctx: CanvasRenderingContext2D, h: HeadFrame, look: FigureLook): void {
  const aDown = h.aUp + Math.PI;
  const col = hairColor(look);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(h.c.x, h.c.y, h.r + 1.5, aDown + 0.55 * h.m, aDown - 1.35 * h.m, h.m === 1);
  ctx.closePath();
  ctx.fill();
  // Schnurrbart
  line(ctx, add(h.c, [h.fwd, h.r - 6], [h.down, 4]), add(h.c, [h.fwd, h.r + 0.5], [h.down, 3]), 3.2, shade(col, 0.85));
}

function headband(ctx: CanvasRenderingContext2D, h: HeadFrame, look: FigureLook): void {
  const col = look.colors.accent;
  const front = add(h.c, [h.fwd, h.r - 0.5], [h.up, 6]);
  const back = add(h.c, [h.back, h.r - 0.5], [h.up, 4]);
  outlined(ctx, back, front, 4.5, col, shade(col, 0.45));
  // Bänder hinten
  line(ctx, back, add(back, [h.back, 9], [h.down, 7]), 3.5, col);
  line(ctx, back, add(back, [h.back, 6], [h.down, 11]), 3.5, shade(col, 0.85));
}

function flatCap(ctx: CanvasRenderingContext2D, h: HeadFrame): void {
  const tweed = '#6b5b4a';
  const p1 = add(h.c, [h.back, h.r + 1.5], [h.up, 2]);
  const p2 = add(h.c, [h.fwd, h.r + 0.5], [h.up, 5.5]);
  const a1 = Math.atan2(p1.y - h.c.y, p1.x - h.c.x);
  const a2 = Math.atan2(p2.y - h.c.y, p2.x - h.c.x);
  ctx.beginPath();
  ctx.arc(h.c.x, h.c.y, h.r + 2.5, a1, a2, h.m === -1);
  ctx.lineTo(add(p2, [h.fwd, 9], [h.down, 0.5]).x, add(p2, [h.fwd, 9], [h.down, 0.5]).y);
  ctx.lineTo(add(p2, [h.down, 2]).x, add(p2, [h.down, 2]).y);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#2e261e';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = tweed;
  ctx.fill();
  // Naht und Knopf
  line(ctx, add(h.c, [h.up, h.r - 1], [h.back, 3]), add(h.c, [h.up, 7], [h.fwd, 10]), 1.5, shade(tweed, 0.7));
  disc(ctx, add(h.c, [h.up, h.r + 2]), 2.2, shade(tweed, 0.8));
}

function glasses(ctx: CanvasRenderingContext2D, h: HeadFrame): void {
  const eye = add(h.c, [h.fwd, 8], [h.up, 3]);
  ctx.strokeStyle = '#1b1b1b';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(eye.x, eye.y, 4.6, 0, Math.PI * 2);
  ctx.stroke();
  line(ctx, add(eye, [h.back, 4.6]), add(h.c, [h.back, 1.5], [h.up, 3.5]), 1.6, '#1b1b1b');
}

// ---------------------------------------------------------------- Rumpf

function towel(ctx: CanvasRenderingContext2D, j: Joints): void {
  const s = j.shoulder;
  const fwd = { x: j.mirror, y: 0 };
  const down = { x: 0, y: 1 };
  const front = add(s, [down, 30], [fwd, 5]);
  const back = add(s, [down, 22], [fwd, -9]);
  outlined(ctx, add(s, [fwd, -3]), back, 11, '#f1f1f1', '#9e9e9e', 'butt');
  outlined(ctx, add(s, [fwd, 1]), front, 11, '#fafafa', '#9e9e9e', 'butt');
  line(ctx, add(front, [down, -6]), add(front, [down, -3]), 11, '#1e88e5', 'butt');
  disc(ctx, add(s, [down, -1]), 6.5, '#f5f5f5', '#9e9e9e');
}

function whistle(ctx: CanvasRenderingContext2D, j: Joints): void {
  const fwd = { x: j.mirror, y: 0 };
  const chest = add(lerp(j.neck, j.pelvis, 0.34), [fwd, 8]);
  line(ctx, add(j.neck, [fwd, -4]), chest, 1.4, '#212121');
  line(ctx, add(j.neck, [fwd, 5]), chest, 1.4, '#212121');
  outlined(ctx, chest, add(chest, [fwd, 7], [{ x: 0, y: 1 }, 1]), 5, '#cfd8dc', '#455a64', 'butt');
  disc(ctx, add(chest, [fwd, 1]), 3, '#b0bec5');
}

// ---------------------------------------------------------------- Tattoos und Narben

const INK = 'rgba(24,46,64,0.78)';

/** Tattoo auf dem Unterarm: zwei Bänder und eine Raute dazwischen. */
function armTattoo(ctx: CanvasRenderingContext2D, j: Joints, near: boolean): void {
  const { elbow, hand } = fistOf(j, near);
  const ink = near ? INK : 'rgba(24,46,64,0.55)';
  const dx = hand.x - elbow.x;
  const dy = hand.y - elbow.y;
  const len = Math.hypot(dx, dy) || 1;
  const n = { x: -dy / len, y: dx / len };
  for (const t of [0.22, 0.68]) {
    const c = lerp(elbow, hand, t);
    line(ctx, add(c, [n, 5]), add(c, [n, -5]), 2.2, ink, 'butt');
  }
  const a = lerp(elbow, hand, 0.32);
  const b = lerp(elbow, hand, 0.58);
  const m = lerp(a, b, 0.5);
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(m.x + n.x * 4, m.y + n.y * 4);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(m.x - n.x * 4, m.y - n.y * 4);
  ctx.closePath();
  ctx.fill();
}

/** Motiv am Hals und oberen Brustrand, das über den Kragen schaut: zwei Schwingen. */
function chestTattoo(ctx: CanvasRenderingContext2D, j: Joints): void {
  const up = { x: 0, y: -1 };
  const fwd = { x: j.mirror, y: 0 };
  const base = add(j.neck, [up, 3]);
  line(ctx, add(base, [fwd, -1]), add(base, [fwd, 7], [up, 6]), 2.4, INK);
  line(ctx, add(base, [fwd, -1]), add(base, [fwd, -8], [up, 5]), 2.4, INK);
  line(ctx, add(base, [up, -1]), add(base, [up, 9]), 1.8, INK);
  disc(ctx, add(base, [up, 1]), 2.2, INK);
}

/** Helle Narbe quer über Braue und Wange. */
function scar(ctx: CanvasRenderingContext2D, h: HeadFrame): void {
  const a = add(h.c, [h.fwd, h.r - 9], [h.up, 8]);
  const b = add(h.c, [h.fwd, h.r - 3], [h.down, 2]);
  line(ctx, a, b, 2.2, 'rgba(240,205,190,0.95)');
  for (const t of [0.3, 0.65]) {
    const c = lerp(a, b, t);
    line(ctx, add(c, [h.up, 2]), add(c, [h.down, 2]), 1.2, 'rgba(160,90,80,0.8)');
  }
}

// ---------------------------------------------------------------- Einstieg

export function drawAccessories(ctx: CanvasRenderingContext2D, j: Joints, look: FigureLook, layer: AccessoryLayer): void {
  if (!look.accessories || look.accessories.length === 0) return;
  const has = (a: Accessory) => hasAccessory(look, a);
  if (layer === 'back') {
    if (has('ponytail')) ponytail(ctx, headFrame(j), look);
    if (has('pads')) mitt(ctx, j, false);
    if (has('thaiPads')) thaiPad(ctx, j, false);
    if (has('tattooArm')) armTattoo(ctx, j, false);
    return;
  }
  if (layer === 'front') {
    if (has('pads')) mitt(ctx, j, true);
    if (has('thaiPads')) thaiPad(ctx, j, true);
    if (has('tattooArm')) armTattoo(ctx, j, true);
    return;
  }
  const h = headFrame(j);
  if (has('towel')) towel(ctx, j);
  if (has('whistle')) whistle(ctx, j);
  if (has('bald')) fringe(ctx, h, look);
  if (has('greyHair')) sideburn(ctx, h);
  if (has('beard')) beard(ctx, h, look);
  if (has('headband')) headband(ctx, h, look);
  if (has('flatCap')) flatCap(ctx, h);
  if (has('glasses')) glasses(ctx, h);
  if (has('tattooChest')) chestTattoo(ctx, j);
  if (has('scar')) scar(ctx, h);
}

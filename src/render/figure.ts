import type { Colors, Outfit } from '../sim/types';
import { drawAccessories, hairColor, hasAccessory, type Accessory } from './accessories';
import { mix, shade } from './color';
import { BONES, type Joints, type Vec } from './skeleton';

export interface FigureLook {
  outfit: Outfit;
  colors: Colors;
  /** 0..1: kurzes Aufblitzen bei Treffern. */
  flash?: number;
  /** Nur Trainer und Statisten (Kämpfer tragen nie Pratzen). */
  accessories?: Accessory[];
}

const BASE_W = { thigh: 19, shin: 14, uArm: 13, fArm: 11.5, neck: 11, foot: 9, fist: 7.5 };

export interface BodyWidths {
  thigh: number; shin: number; uArm: number; fArm: number; neck: number; foot: number; fist: number;
  /** Faktor für Schulter- und Taillenbreite. */
  torso: number;
}

/** Gliederbreiten nach Muskeln (0–100): Oberarm, Oberschenkel und Schultern bis +35 %, Unterarm und Schienbein bis +20 %. */
export function bodyWidths(muscle = 0): BodyWidths {
  const m = Math.max(0, Math.min(100, muscle)) / 100;
  const big = 1 + 0.35 * m;
  const mid = 1 + 0.2 * m;
  return {
    thigh: BASE_W.thigh * big,
    shin: BASE_W.shin * mid,
    uArm: BASE_W.uArm * big,
    fArm: BASE_W.fArm * mid,
    neck: BASE_W.neck * mid,
    foot: BASE_W.foot,
    fist: BASE_W.fist,
    torso: big,
  };
}
const OUTLINE = 2.5;

function lerp(a: Vec, b: Vec, t: number): Vec {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function seg(ctx: CanvasRenderingContext2D, a: Vec, b: Vec, w: number, fill: string, outline: string | null, cap: CanvasLineCap = 'round'): void {
  ctx.lineCap = cap;
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = w + OUTLINE * 2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.strokeStyle = fill;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function dot(ctx: CanvasRenderingContext2D, p: Vec, r: number, fill: string, outline: string | null): void {
  if (outline) {
    ctx.fillStyle = outline;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + OUTLINE, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
}

interface Palette {
  skin: string;
  skinLine: string;
  top: string;
  topLine: string;
  bottom: string;
  bottomLine: string;
  accent: string;
  hair: string;
}

function palette(look: FigureLook, far: boolean): Palette {
  const f = far ? 0.72 : 1;
  const fl = look.flash ?? 0;
  const tint = (c: string) => (fl > 0 ? mix(shade(c, f), '#ffffff', fl * 0.7) : shade(c, f));
  const o = look.outfit;
  const topColor = look.colors.topColor;
  const bottomColor = o.bottom === 'singlet' ? topColor : look.colors.bottomColor;
  return {
    skin: tint(o.skin),
    skinLine: shade(o.skin, 0.45 * f),
    top: tint(topColor),
    topLine: shade(topColor, 0.4 * f),
    bottom: tint(bottomColor),
    bottomLine: shade(bottomColor, 0.4 * f),
    accent: tint(look.colors.accent),
    hair: shade(hairColor(look), f),
  };
}

function sleeveCover(o: Outfit): [number, number] {
  switch (o.top) {
    case 'rashguard': return [1, 0.88];
    case 'compression': return [0.72, 0];
    case 'tee': return [0.45, 0];
    case 'singlet': return [0, 0];
  }
}

function legCover(o: Outfit): [number, number] {
  switch (o.bottom) {
    case 'shorts': return [0.62, 0];
    case 'longPants': return [1, 0.9];
    case 'spats': return [1, 0.74];
    case 'singlet': return [0.3, 0];
  }
}

function drawArm(ctx: CanvasRenderingContext2D, j: Joints, near: boolean, look: FigureLook): void {
  const W = bodyWidths(look.outfit.muscle);
  const p = palette(look, !near);
  const elbow = near ? j.elbowN : j.elbowF;
  const hand = near ? j.handN : j.handF;
  const [su, sf] = sleeveCover(look.outfit);
  seg(ctx, j.shoulder, elbow, W.uArm, p.skin, p.skinLine);
  seg(ctx, elbow, hand, W.fArm, p.skin, p.skinLine);
  if (su > 0) {
    dot(ctx, j.shoulder, (W.uArm + 3) / 2, p.top, p.topLine);
    seg(ctx, j.shoulder, lerp(j.shoulder, elbow, su), W.uArm + 3, p.top, p.topLine, su >= 1 ? 'round' : 'butt');
  }
  if (sf > 0) {
    seg(ctx, elbow, lerp(elbow, hand, sf), W.fArm + 2.5, p.top, p.topLine, 'butt');
    seg(ctx, lerp(elbow, hand, sf - 0.08), lerp(elbow, hand, sf), W.fArm + 2.5, p.accent, null, 'butt');
  } else if (su > 0) {
    // Ellbogen-Gelenk füllen, falls Ärmel vor dem Ellbogen endet
    dot(ctx, elbow, W.fArm / 2, p.skin, null);
  }
  if (look.outfit.armbands) {
    const at = lerp(j.shoulder, elbow, 0.45);
    seg(ctx, lerp(at, elbow, -0.06), lerp(at, elbow, 0.08), W.uArm + 4, p.accent, shade(look.colors.accent, 0.4));
  }
  // Faust: leicht über das Handgelenk hinaus
  const fist = lerp(elbow, hand, 1.08);
  dot(ctx, fist, W.fist, p.skin, p.skinLine);
}

function drawLeg(ctx: CanvasRenderingContext2D, j: Joints, near: boolean, look: FigureLook): void {
  const W = bodyWidths(look.outfit.muscle);
  const p = palette(look, !near);
  const knee = near ? j.kneeN : j.kneeF;
  const foot = near ? j.footN : j.footF;
  const toe = near ? j.toeN : j.toeF;
  const [ct, cs] = legCover(look.outfit);
  seg(ctx, j.pelvis, knee, W.thigh, p.skin, p.skinLine);
  seg(ctx, knee, foot, W.shin, p.skin, p.skinLine);
  seg(ctx, foot, toe, W.foot, p.skin, p.skinLine);
  if (ct > 0) seg(ctx, j.pelvis, lerp(j.pelvis, knee, ct), W.thigh + 5, p.bottom, p.bottomLine, ct >= 1 ? 'round' : 'butt');
  if (cs > 0) seg(ctx, knee, lerp(knee, foot, cs), W.shin + 4, p.bottom, p.bottomLine, 'butt');
  if (ct >= 1 && cs > 0) dot(ctx, knee, (W.shin + 4) / 2 + 1, p.bottom, null);
  if (ct > 0 && cs === 0) {
    // Saum der Shorts
    const e0 = lerp(j.pelvis, knee, ct - 0.1);
    seg(ctx, e0, lerp(j.pelvis, knee, ct), W.thigh + 5, p.accent, null, 'butt');
  }
}

function drawTorso(ctx: CanvasRenderingContext2D, j: Joints, look: FigureLook): void {
  const W = bodyWidths(look.outfit.muscle);
  const p = palette(look, false);
  const dx = j.neck.x - j.pelvis.x;
  const dy = j.neck.y - j.pelvis.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const sh = 17 * W.torso;
  const wa = 13 * (1 + (W.torso - 1) * 0.4);
  const top = lerp(j.pelvis, j.neck, 0.92);
  const pts: Vec[] = [
    { x: j.pelvis.x + nx * wa, y: j.pelvis.y + ny * wa },
    { x: top.x + nx * sh, y: top.y + ny * sh },
    { x: top.x - nx * sh, y: top.y - ny * sh },
    { x: j.pelvis.x - nx * wa, y: j.pelvis.y - ny * wa },
  ];
  // Hals
  seg(ctx, j.neck, lerp(j.neck, j.head, 0.6), W.neck, p.skin, p.skinLine);
  // Becken (Hose)
  dot(ctx, j.pelvis, 14, p.bottom, p.bottomLine);
  // Oberkörper (Shirt)
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (const q of pts.slice(1)) ctx.lineTo(q.x, q.y);
  ctx.closePath();
  ctx.strokeStyle = p.topLine;
  ctx.lineWidth = OUTLINE * 2 + 8;
  ctx.stroke();
  ctx.fillStyle = p.top;
  ctx.strokeStyle = p.top;
  ctx.lineWidth = 8;
  ctx.fill();
  ctx.stroke();
  const o = look.outfit;
  if (o.top === 'singlet') {
    // Träger und Ausschnitt: Haut am oberen Brustbereich
    const chest = lerp(j.pelvis, j.neck, 0.86);
    seg(ctx, chest, lerp(j.pelvis, j.neck, 1.0), 10, p.skin, null);
  }
  if (o.top === 'rashguard') {
    // Seitenpanel
    seg(ctx, lerp(pts[0], pts[1], 0.1), lerp(pts[0], pts[1], 0.9), 4, p.accent, null);
  } else {
    // Kragen
    const c = lerp(j.pelvis, j.neck, 0.95);
    seg(ctx, { x: c.x + nx * 6, y: c.y + ny * 6 }, { x: c.x - nx * 6, y: c.y - ny * 6 }, 3, p.accent, null);
  }
  // Bund
  const w0 = lerp(j.pelvis, j.neck, 0.08);
  const bandColor = o.belt ? p.accent : o.bottom === 'singlet' ? p.top : shade(look.colors.bottomColor, 0.75);
  seg(ctx, { x: w0.x + nx * (wa + 1), y: w0.y + ny * (wa + 1) }, { x: w0.x - nx * (wa + 1), y: w0.y - ny * (wa + 1) }, o.belt ? 6 : 4, bandColor, null);
  if (o.belt) {
    const knot = { x: w0.x + Math.cos((j.torsoAngle + 90) * Math.PI / 180) * 0, y: w0.y };
    const fwd = j.mirror;
    seg(ctx, { x: knot.x + fwd * 8, y: knot.y }, { x: knot.x + fwd * 13, y: knot.y + 12 }, 4, p.accent, null);
  }
}

function drawHead(ctx: CanvasRenderingContext2D, j: Joints, look: FigureLook): void {
  const p = palette(look, false);
  const r = BONES.headR;
  dot(ctx, j.head, r, p.skin, p.skinLine);
  const a = (j.headAngle * Math.PI) / 180;
  // Blickrichtung: senkrecht zur Halsachse, nach vorn
  const face = j.mirror === 1 ? a + Math.PI / 2 : a - Math.PI / 2;
  // Haare auf der Rückseite / oben (Glatze: nur Haarkranz, kommt mit dem Zubehör)
  if (!hasAccessory(look, 'bald')) {
    ctx.fillStyle = p.hair;
    ctx.beginPath();
    const back = face + Math.PI;
    if (j.mirror === 1) ctx.arc(j.head.x, j.head.y, r + 1, back - 0.9, back + 1.9);
    else ctx.arc(j.head.x, j.head.y, r + 1, back - 1.9, back + 0.9);
    ctx.closePath();
    ctx.fill();
  }
  // Auge
  const ex = j.head.x + Math.cos(face) * 8 + Math.cos(a) * 3;
  const ey = j.head.y + Math.sin(face) * 8 + Math.sin(a) * 3;
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(ex, ey, 1.9, 0, Math.PI * 2);
  ctx.fill();
  // Ohr
  ctx.fillStyle = shade(look.outfit.skin, 0.8);
  ctx.beginPath();
  ctx.arc(j.head.x - Math.cos(face) * 1, j.head.y - Math.sin(face) * 1, 3.2, 0, Math.PI * 2);
  ctx.fill();
}

export type FigurePart = 'all' | 'back' | 'front';

/**
 * Zeichnet eine Figur. 'back' = alles außer den kameranahen Gliedern, 'front' = nur diese.
 * So können Gliedmaßen am Boden vor dem Gegner liegen (z. B. Guard-Beine).
 */
export function drawFigure(ctx: CanvasRenderingContext2D, j: Joints, look: FigureLook, part: FigurePart = 'all'): void {
  if (part !== 'front') {
    drawArm(ctx, j, false, look);
    drawAccessories(ctx, j, look, 'back');
    drawLeg(ctx, j, false, look);
    drawTorso(ctx, j, look);
    drawHead(ctx, j, look);
    drawAccessories(ctx, j, look, 'body');
  }
  if (part !== 'back') {
    drawLeg(ctx, j, true, look);
    drawArm(ctx, j, true, look);
    drawAccessories(ctx, j, look, 'front');
  }
}

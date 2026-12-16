import type { Colors, Outfit } from '../sim/types';
import { drawAccessories, hairColor, hasAccessory, type Accessory } from './accessories';
import { mix, shade } from './color';
import { BONES, type Joints, type Vec } from './skeleton';
import { LINE, add, crease, frame, lightStops, limb, litFill, oval, type LimbShape } from './body';
import { faceShape } from './face';
import type { FigureState } from './motion/figureState';

export interface FigureLook {
  outfit: Outfit;
  colors: Colors;
  /** 0..1: kurzes Aufblitzen bei Treffern. */
  flash?: number;
  /** Nur Trainer und Statisten (Kämpfer tragen nie Pratzen). */
  accessories?: Accessory[];
  /** 0..1: Schweiß – Glanzlichter auf der Haut, dunkle Flecken im Stoff. */
  sweat?: number;
  /** 0..1: Rötungen und Schwellungen im Gesicht. */
  bruise?: number;
  /** 0..1: Cut über dem Auge – Riss an der Braue und Blut, das übers Gesicht läuft. */
  cut?: number;
  /** Nur Kämpfer im Kampf: Ausdruck, Muskeln, Haut, Kleidung. */
  state?: FigureState;
  /** Farbe des Mundschutzes (nur Kämpfer im Kampf). */
  mouthguard?: string;
  /** 0..1: Rötung der Oberschenkel aus dem Beinschaden (sichtbar auf nackter Haut). */
  legRed?: number;
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** Aussehen aus dem Kampfzustand: müde → verschwitzt, angeschlagen → gerötet. */
export function fightLook(f: { stamina: number; health: number; swell?: number; cut?: number; leg?: number }, round = 1): { sweat: number; bruise: number; cut: number; legRed: number } {
  // Schwellung im Gesicht kommt vor allem aus Kopftreffern (swell), etwas auch aus dem Gesamtschaden
  // Schweiß sammelt sich über die Runden: ab Runde 2 bleibt die Haut nass, auch wenn die Luft wieder da ist
  const wet = Math.min(0.6, Math.max(0, round - 1) * 0.18);
  return {
    sweat: clamp01(Math.max(wet, 1 - f.stamina / 100)),
    bruise: clamp01(Math.max((f.swell ?? 0) / 100, (100 - f.health) / 200)),
    cut: clamp01((f.cut ?? 0) / 100),
    legRed: clamp01((f.leg ?? 0) / 100),
  };
}

/** Angespannter Muskel: dicker an der dicksten Stelle (bis +8 %), stärkerer Muskelbauch (bis +60 %); `dent` drückt ihn ein (bis −10 %). */
export function tensed(s: LimbShape, t: number, dent = 0): LimbShape {
  if (t <= 0 && dent <= 0) return s;
  return { ...s, wm: s.wm * (1 + 0.08 * t) * (1 - 0.1 * dent), bulge: s.bulge === undefined ? undefined : s.bulge * (1 + 0.6 * t) };
}

/** Haut, die sich vor Anstrengung rötet (flush 0..1). */
export function flushed(skin: string, flush: number): string {
  return flush <= 0 ? skin : mix(skin, '#c4553f', 0.14 * Math.min(1, flush));
}

/** Wie deutlich sich Muskeln abzeichnen (0..1): mit dem Muskelwert, stärker angespannt. */
export function definition(muscle: number, tense: number): number {
  return clamp01((Math.max(0, muscle) / 100) * (0.6 + 0.4 * clamp01(tense)));
}

/** Darunter zeichnet sich nichts ab. */
const DEFINITION_MIN = 0.15;
/** Ab diesem Muskelwert tritt bei Anspannung eine Ader am Unterarm hervor. */
const VEIN_MUSCLE = 40;

/** Rötung auf der Haut (Treffer, Blocks). */
/** Farbe der Bandagen an Handgelenk und Knöcheln. */
export const WRAP = '#f2efe6';

/** Breite des Hosensaums am Knie; kurze Hosen weiten sich am schwingenden Bein (kick 0..1). */
export function hemWidth(thigh: number, cover: number, kick: number): number {
  return cover < 1 ? thigh + 8 + 5 * Math.min(1, Math.abs(kick)) : thigh + 5;
}

/**
 * Gürtelende: hängt auf dem Bildschirm nach unten und schwingt gegen die Bewegung (sway -1..1);
 * `swing` (Bogenmaß, Pendel) dreht es zusätzlich um den Knoten, positiv nach rechts.
 */
export function beltTail(knot: Vec, mirror: 1 | -1, sway: number, swing = 0): [Vec, Vec] {
  const s = Math.max(-1, Math.min(1, sway));
  const c = Math.cos(-swing);
  const n = Math.sin(-swing);
  const turn = (dx: number, dy: number): Vec => ({ x: knot.x + dx * c - dy * n, y: knot.y + dx * n + dy * c });
  return [turn(mirror * 2 - s * 3 * mirror, 7), turn(mirror * 3 - s * 8 * mirror, 15)];
}

/** Blut an Faust und Fuß (Anfang der rgba-Farbe, dahinter die Deckkraft). */
export const GORE = 'rgba(120,10,16,';

/** Schatten unter dem Kinn. */
export const CHIN_SHADOW = 'rgba(40,20,15,0.22)';

const red = (alpha: number) => `rgba(200,40,45,${alpha.toFixed(3)})`;

/** Glanzlicht auf nasser Haut (nur bei Schweiß). */
function sheen(ctx: CanvasRenderingContext2D, c: Vec, rx: number, ry: number, rot: number, look: FigureLook, k = 1): void {
  const s = look.sweat ?? 0;
  if (s < 0.05) return;
  oval(ctx, c, rx, ry, rot);
  ctx.fillStyle = `rgba(255,255,255,${(0.1 + s * 0.32) * k})`;
  ctx.fill();
}

/** Lichtseite eines Glieds: die Normale, die nach oben zeigt. */
function upSide(a: Vec, b: Vec): Vec {
  const { n } = frame(a, b);
  return n.y <= 0 ? n : { x: -n.x, y: -n.y };
}

const BASE_W = { thigh: 19, shin: 14, uArm: 13, fArm: 11.5, neck: 11, foot: 9, fist: 7.5 };

export interface BodyWidths {
  thigh: number; shin: number; uArm: number; fArm: number; neck: number; foot: number; fist: number;
  /** Faktor für Schulter- und Taillenbreite. */
  torso: number;
}

/**
 * Gliederbreiten nach Muskeln (0–100): Oberarm, Oberschenkel und Schultern bis +35 %, Unterarm und Schienbein bis +20 %.
 * Körperbau (Gewichtsklasse, −1..1) macht alles schmaler oder breiter; eine Kämpferin hat schmalere Arme und Hals.
 */
export function bodyWidths(muscle = 0, build = 0, body?: 'f'): BodyWidths {
  const m = Math.max(0, Math.min(100, muscle)) / 100;
  const b = Math.max(-1, Math.min(1, build));
  const big = (1 + 0.35 * m) * (1 + 0.1 * b);
  const mid = (1 + 0.2 * m) * (1 + 0.07 * b);
  const arm = body === 'f' ? 0.84 : 1;
  return {
    thigh: BASE_W.thigh * big,
    shin: BASE_W.shin * mid,
    uArm: BASE_W.uArm * big * arm,
    fArm: BASE_W.fArm * mid * arm,
    neck: BASE_W.neck * mid * (body === 'f' ? 0.86 : 1),
    foot: BASE_W.foot,
    fist: BASE_W.fist * (body === 'f' ? 0.92 : 1),
    torso: (1 + 0.35 * m) * (1 + 0.06 * b),
  };
}

const widthsOf = (o: Outfit): BodyWidths => bodyWidths(o.muscle, o.build, o.body);

export interface TorsoShape {
  /** Faktoren auf Schulter-, Taillen- und Hüftbreite. */
  shoulder: number;
  waist: number;
  hip: number;
  /** 0 = flach, 1 = angedeutete Brust. */
  chest: number;
  /** 0..1: Bauch der Schweren. */
  belly: number;
}

/** Rumpfform aus Körperbau und Körper (ohne Angabe alles 1/0, also wie bisher). */
export function torsoShape(o: { build?: number; body?: 'f' }): TorsoShape {
  const b = Math.max(-1, Math.min(1, o.build ?? 0));
  const f = o.body === 'f';
  return {
    shoulder: f ? 0.86 : 1,
    waist: (1 + (b > 0 ? 0.12 * b : 0.06 * b)) * (f ? 0.86 : 1),
    hip: (1 + 0.05 * b) * (f ? 1.14 : 1),
    chest: f ? 1 : 0,
    belly: Math.max(0, b),
  };
}
function lerp(a: Vec, b: Vec, t: number): Vec {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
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
  // im Kampf rötet sich die Haut mit Anstrengung und Erschöpfung
  const st = look.state;
  const skin = st ? flushed(o.skin, clamp01(0.5 * (look.sweat ?? 0) + 0.35 * st.effort)) : o.skin;
  return {
    skin: tint(skin),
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

/** Muskelbauch zeigt nach vorn (Bizeps, Quadrizeps) bzw. nach hinten (Wade): Seite relativ zur Gliednormalen. */
const FRONT = (j: Joints): 1 | -1 => (j.mirror === 1 ? -1 : 1);
const BACK = (j: Joints): 1 | -1 => (j.mirror === 1 ? 1 : -1);

function drawFist(ctx: CanvasRenderingContext2D, elbow: Vec, hand: Vec, r: number, p: Palette, look: FigureLook, gore = 0): void {
  const { d, n } = frame(elbow, hand);
  const c = add(hand, d, r * 0.55);
  const rot = Math.atan2(d.y, d.x);
  // Bandagen nur im Kampf: ohne Zustand (Gym, Stadt, Spind) bleibt die Figur wie bisher
  const wraps = !!look.outfit.wraps && !!look.state;
  const wet = look.sweat ?? 0;
  const wrapFill = (): void => {
    ctx.fillStyle = WRAP;
    ctx.fill();
    if (wet > 0.3) {
      ctx.fillStyle = `rgba(0,0,0,${(wet - 0.3) * 0.22})`;
      ctx.fill();
    }
  };
  if (wraps) {
    // Bandage ums Handgelenk
    limb(ctx, add(hand, d, -r * 0.9), add(hand, d, r * 0.25), { w0: r * 1.25, wm: r * 1.3, w1: r * 1.35, mid: 0.5, cap0: 'flat', cap1: 'flat' }, { fill: WRAP, line: shade(WRAP, 0.7) });
    if (wet > 0.3) {
      ctx.fillStyle = `rgba(0,0,0,${(wet - 0.3) * 0.22})`;
      ctx.fill();
    }
    for (const k of [-0.55, -0.15]) {
      const q = add(hand, d, r * k);
      crease(ctx, add(q, n, r * 0.62), add(add(q, d, r * 0.12), n, 0), add(q, n, -r * 0.62), shade(WRAP, 0.78), 1);
    }
  }
  // Faust: gerundeter Block, Knöchel vorn, Daumen oben
  oval(ctx, c, r * 1.12, r * 0.95, rot);
  ctx.strokeStyle = p.skinLine;
  ctx.lineWidth = LINE * 2;
  ctx.stroke();
  ctx.fillStyle = litFill(ctx, c, n, r, p.skin);
  ctx.fill();
  const up = n.y <= 0 ? 1 : -1;
  const kn = add(c, d, r * 0.62);
  for (let k = -1; k <= 1; k++) {
    const q = add(kn, n, k * r * 0.42);
    crease(ctx, add(q, d, -r * 0.22), add(q, d, -r * 0.05), add(q, d, r * 0.18), p.skinLine, 1);
  }
  oval(ctx, add(add(c, n, up * r * 0.62), d, -r * 0.05), r * 0.5, r * 0.3, rot);
  ctx.fillStyle = shade(p.skin, 0.9);
  ctx.fill();
  if (wraps) {
    // Bandage über den Knöcheln, quer gewickelt
    oval(ctx, add(c, d, r * 0.25), r * 0.62, r * 0.9, rot);
    wrapFill();
    crease(ctx, add(add(c, d, r * 0.05), n, r * 0.75), add(c, d, r * 0.35), add(add(c, d, r * 0.15), n, -r * 0.75), shade(WRAP, 0.78), 1);
  }
  if (gore > 0.02) {
    // Blut des Gegners auf den Knöcheln
    oval(ctx, add(c, d, r * 0.7), r * 0.32, r * 0.55, rot);
    ctx.fillStyle = `${GORE}${(0.65 * gore).toFixed(3)})`;
    ctx.fill();
  }
}

function drawArm(ctx: CanvasRenderingContext2D, j: Joints, near: boolean, look: FigureLook): void {
  const W = widthsOf(look.outfit);
  const p = palette(look, !near);
  const elbow = near ? j.elbowN : j.elbowF;
  const hand = near ? j.handN : j.handF;
  const [su, sf] = sleeveCover(look.outfit);
  const m = (look.outfit.muscle ?? 0) / 100;
  const skin = { fill: p.skin, line: p.skinLine };
  const front = FRONT(j);
  // Oberarm: Schulter rund, Bizeps vorn, schmaler zum Ellbogen
  const upper: LimbShape = { w0: W.uArm * 1.08, wm: W.uArm * 1.06, w1: W.fArm * 0.92, mid: 0.42, bulge: 1.2 + 2.2 * m, side: front };
  // Unterarm: kräftig unter dem Ellbogen, schmales Handgelenk
  const lower: LimbShape = { w0: W.fArm * 0.95, wm: W.fArm * 1.12, w1: W.fArm * 0.66, mid: 0.28, bulge: 0.8 + 1.2 * m, side: (-front) as 1 | -1 };
  const st = look.state;
  const t = st ? (near ? st.tense.armN : st.tense.armF) : 0;
  limb(ctx, elbow, hand, tensed(lower, t), skin);
  limb(ctx, j.shoulder, elbow, tensed(upper, t), skin);
  if (st && t > 0.3 && su === 0) {
    // angespannter Bizeps: helle Kante auf dem Muskel
    const { n } = frame(j.shoulder, elbow);
    crease(ctx, lerp(j.shoulder, elbow, 0.3), add(lerp(j.shoulder, elbow, 0.5), n, front * W.uArm * 0.42), lerp(j.shoulder, elbow, 0.72), mix(p.skin, '#ffffff', 0.3), 1.3 * t);
  }
  if (st && sf < 0.5) {
    // Muskeltrennung am Unterarm, bei Anspannung eine Ader
    const def = definition(look.outfit.muscle ?? 0, t);
    const { n } = frame(elbow, hand);
    if (def >= DEFINITION_MIN) {
      crease(ctx, add(lerp(elbow, hand, 0.12), n, front * W.fArm * 0.2), add(lerp(elbow, hand, 0.35), n, front * W.fArm * 0.36), lerp(elbow, hand, 0.66), `rgba(60,30,20,${(0.32 * def).toFixed(3)})`, 1.1);
    }
    if ((look.outfit.muscle ?? 0) >= VEIN_MUSCLE && t > 0.5) {
      crease(ctx, add(lerp(elbow, hand, 0.3), n, -front * W.fArm * 0.15), add(lerp(elbow, hand, 0.5), n, -front * W.fArm * 0.3), add(lerp(elbow, hand, 0.75), n, -front * W.fArm * 0.1), mix(p.skin, '#5a6c9a', 0.35), 1);
    }
  }
  if (st && st.arms > 0.02 && sf < 0.5) {
    // vom Blocken gerötete Unterarme
    oval(ctx, lerp(elbow, hand, 0.5), W.fArm * 0.75, W.fArm * 0.42, Math.atan2(hand.y - elbow.y, hand.x - elbow.x));
    ctx.fillStyle = red(0.4 * st.arms);
    ctx.fill();
  }
  if (su === 0) {
    // Schultermuskel und Trennlinie Bizeps/Trizeps
    const { n } = frame(j.shoulder, elbow);
    const del = lerp(j.shoulder, elbow, 0.2);
    oval(ctx, del, W.uArm * 0.58, W.uArm * 0.5, Math.atan2(elbow.y - j.shoulder.y, elbow.x - j.shoulder.x));
    ctx.fillStyle = mix(p.skin, '#ffffff', 0.08);
    ctx.fill();
    crease(ctx, lerp(j.shoulder, elbow, 0.38), add(lerp(j.shoulder, elbow, 0.6), n, front * 1.5), lerp(j.shoulder, elbow, 0.82), shade(p.skin, 0.8), 1.2);
  }
  {
    const ang = (a: Vec, b: Vec) => Math.atan2(b.y - a.y, b.x - a.x);
    const uf = upSide(elbow, hand), uu = upSide(j.shoulder, elbow);
    sheen(ctx, add(lerp(elbow, hand, 0.4), uf, W.fArm * 0.22), W.fArm * 0.9, 1.4, ang(elbow, hand), look);
    sheen(ctx, add(lerp(j.shoulder, elbow, 0.45), uu, W.uArm * 0.24), W.uArm * 0.9, 1.6, ang(j.shoulder, elbow), look);
  }
  if (su > 0) {
    const end = lerp(j.shoulder, elbow, su);
    limb(ctx, j.shoulder, end, { w0: W.uArm + 5, wm: W.uArm + 5, w1: W.uArm + 3.5, mid: 0.4, cap1: su >= 1 ? 'round' : 'flat' }, { fill: p.top, line: p.topLine });
    if (su < 1) {
      const { n } = frame(j.shoulder, elbow);
      crease(ctx, add(end, n, (W.uArm + 3.5) / 2), lerp(end, j.shoulder, 0.08), add(end, n, -(W.uArm + 3.5) / 2), p.accent, 2.2);
    }
  }
  if (sf > 0) {
    const end = lerp(elbow, hand, sf);
    limb(ctx, elbow, end, { w0: W.fArm + 4, wm: W.fArm + 4, w1: W.fArm + 2.5, mid: 0.3, cap1: 'flat' }, { fill: p.top, line: p.topLine });
    limb(ctx, lerp(elbow, hand, sf - 0.1), end, { w0: W.fArm + 3, wm: W.fArm + 3, w1: W.fArm + 2.5, mid: 0.5, cap0: 'flat', cap1: 'flat' }, { fill: p.accent, line: null });
  }
  if (look.outfit.armbands) {
    const at = lerp(j.shoulder, elbow, 0.45);
    limb(ctx, lerp(at, elbow, -0.07), lerp(at, elbow, 0.08), { w0: W.uArm + 5, wm: W.uArm + 5, w1: W.uArm + 5, mid: 0.5, cap0: 'flat', cap1: 'flat' }, { fill: p.accent, line: shade(look.colors.accent, 0.4) });
  }
  drawFist(ctx, elbow, hand, W.fist, p, look, st ? (near ? st.gore.handN : st.gore.handF) : 0);
}

function drawFoot(ctx: CanvasRenderingContext2D, foot: Vec, toe: Vec, w: number, p: Palette, gore = 0): void {
  const { d } = frame(foot, toe);
  const heel = add(foot, d, -3);
  limb(ctx, heel, add(toe, d, 2), { w0: w * 1.15, wm: w * 1.05, w1: w * 0.8, mid: 0.35 }, { fill: p.skin, line: p.skinLine });
  if (gore > 0.02) {
    // Blut auf dem Spann
    oval(ctx, lerp(foot, toe, 0.45), w * 0.48, w * 0.26, Math.atan2(d.y, d.x));
    ctx.fillStyle = `${GORE}${(0.7 * gore).toFixed(3)})`;
    ctx.fill();
  }
}

function drawLeg(ctx: CanvasRenderingContext2D, j: Joints, near: boolean, look: FigureLook): void {
  const W = widthsOf(look.outfit);
  const p = palette(look, !near);
  const knee = near ? j.kneeN : j.kneeF;
  const foot = near ? j.footN : j.footF;
  const toe = near ? j.toeN : j.toeF;
  const [ct, cs] = legCover(look.outfit);
  const m = (look.outfit.muscle ?? 0) / 100;
  const skin = { fill: p.skin, line: p.skinLine };
  // Schienbein mit Wade hinten, schmaler Knöchel
  const shin: LimbShape = { w0: W.shin * 1.02, wm: W.shin * 1.1, w1: W.shin * 0.62, mid: 0.3, bulge: 1.6 + 1.6 * m, side: BACK(j) };
  // Oberschenkel: breit an der Hüfte, Quadrizeps vorn
  const thigh: LimbShape = { w0: W.thigh * 1.2, wm: W.thigh * 1.14, w1: W.shin * 1.02, mid: 0.4, bulge: 1.4 + 2 * m, side: FRONT(j) };
  const st = look.state;
  const t = st ? (near ? st.tense.legN : st.tense.legF) : 0;
  // ein Lowkick drückt das vordere (kameranahe) Bein kurz ein
  const dent = st && near ? st.legDent : 0;
  drawFoot(ctx, foot, toe, W.foot, p, st ? (near ? st.gore.footN : st.gore.footF) : 0);
  limb(ctx, knee, foot, tensed(shin, t, dent), skin);
  limb(ctx, j.pelvis, knee, tensed(thigh, t, dent), skin);
  // Rötung: dauerhaft aus dem Beinschaden, kurz aufleuchtend nach einem Lowkick
  const redness = Math.max(look.legRed ?? 0, st && near ? st.legFlare * 0.9 : 0);
  if (redness > 0.03 && ct < 1) {
    oval(ctx, lerp(j.pelvis, knee, (ct + 1) / 2), W.thigh * 0.6, W.thigh * 0.42, Math.atan2(knee.y - j.pelvis.y, knee.x - j.pelvis.x));
    ctx.fillStyle = red(0.45 * redness);
    ctx.fill();
  }
  if (st) {
    // Muskeltrennung: Wade hinten, Oberschenkel über dem Knie (nur auf nackter Haut)
    const def = definition(look.outfit.muscle ?? 0, t);
    if (def >= DEFINITION_MIN) {
      const line = `rgba(60,30,20,${(0.3 * def).toFixed(3)})`;
      if (cs === 0) {
        const { n } = frame(knee, foot);
        crease(ctx, add(lerp(knee, foot, 0.12), n, BACK(j) * W.shin * 0.3), add(lerp(knee, foot, 0.3), n, BACK(j) * W.shin * 0.12), lerp(knee, foot, 0.55), line, 1.1);
      }
      if (ct < 0.85) {
        const { n } = frame(j.pelvis, knee);
        crease(ctx, add(lerp(j.pelvis, knee, 0.72), n, FRONT(j) * W.thigh * 0.1), add(lerp(j.pelvis, knee, 0.84), n, FRONT(j) * W.thigh * 0.38), add(lerp(j.pelvis, knee, 0.94), n, FRONT(j) * W.thigh * 0.2), line, 1.1);
      }
    }
  }
  // Kniescheibe
  oval(ctx, add(knee, frame(j.pelvis, knee).n, FRONT(j) * W.shin * 0.35), 3, 3.6, 0);
  ctx.fillStyle = mix(p.skin, '#ffffff', 0.1);
  ctx.fill();
  if (ct > 0) {
    const end = lerp(j.pelvis, knee, ct);
    // der Saum weitet sich am schwingenden Bein und weht gegen die Bewegung
    const kick = st ? st.kick[near ? 0 : 1] : 0;
    const wide = hemWidth(W.thigh, ct, kick);
    const flap = st && ct < 1 ? Math.max(-1, Math.min(1, st.sway)) * -2 * j.mirror : 0;
    if (flap !== 0) end.x += flap;
    limb(ctx, j.pelvis, end, { w0: W.thigh + 6, wm: W.thigh + 6, w1: wide, mid: 0.5, cap1: ct >= 1 ? 'round' : 'flat' }, { fill: p.bottom, line: p.bottomLine });
    // Falten im Stoff
    const { n } = frame(j.pelvis, knee);
    crease(ctx, lerp(j.pelvis, end, 0.35), add(lerp(j.pelvis, end, 0.55), n, 3), add(lerp(j.pelvis, end, 0.75), n, -2), shade(p.bottom, 0.75), 1.3);
    if (cs === 0) {
      limb(ctx, lerp(j.pelvis, knee, ct - 0.1), end, { w0: wide, wm: wide, w1: wide, mid: 0.5, cap0: 'flat', cap1: 'flat' }, { fill: p.accent, line: null });
    }
  }
  if (cs > 0) {
    limb(ctx, knee, lerp(knee, foot, cs), { w0: W.shin + 6, wm: W.shin + 6, w1: W.shin + 4, mid: 0.4, cap1: 'flat' }, { fill: p.bottom, line: p.bottomLine });
    if (ct >= 1) {
      oval(ctx, knee, (W.shin + 6) / 2 + 1, (W.shin + 6) / 2 + 1, 0);
      ctx.fillStyle = p.bottom;
      ctx.fill();
    }
  }
}

function drawTorso(ctx: CanvasRenderingContext2D, j: Joints, look: FigureLook): void {
  const W = widthsOf(look.outfit);
  const p = palette(look, false);
  const o = look.outfit;
  const m = (o.muscle ?? 0) / 100;
  const { d: u, n, len } = frame(j.pelvis, j.neck);
  const F = { x: n.x * j.mirror, y: n.y * j.mirror };
  const at = (t: number, k: number): Vec => ({ x: j.pelvis.x + u.x * len * t + F.x * k, y: j.pelvis.y + u.y * len * t + F.y * k });
  const T = torsoShape(o);
  const sh = 20 * W.torso * T.shoulder;
  const wa = 14.5 * (1 + (W.torso - 1) * 0.4) * T.waist;
  // Hals mit Nackenmuskel
  limb(ctx, j.neck, lerp(j.neck, j.head, 0.62), { w0: W.neck * 1.3, wm: W.neck * 1.05, w1: W.neck, mid: 0.4 }, { fill: p.skin, line: p.skinLine });
  // weicher Schatten unter dem Kinn (das Licht kommt von oben); nur im Kampf, sonst bleibt die Figur wie bisher
  if (look.state) {
    oval(ctx, lerp(j.neck, j.head, 0.5), W.neck * 0.5, 3.2, Math.atan2(j.head.y - j.neck.y, j.head.x - j.neck.x) + Math.PI / 2);
    ctx.fillStyle = CHIN_SHADOW;
    ctx.fill();
  }
  // Becken (Hose)
  oval(ctx, at(0.02, 0), 16, 15 * T.hip, Math.atan2(u.y, u.x));
  ctx.strokeStyle = p.bottomLine;
  ctx.lineWidth = LINE * 2;
  ctx.stroke();
  ctx.fillStyle = litFill(ctx, j.pelvis, F, 15, p.bottom);
  ctx.fill();
  // Oberkörper: Rücken mit Latissimus, Brust vorn, schmale Taille
  ctx.beginPath();
  // T-Shirt-Saum flattert gegen die Bewegung
  const hemX = o.top === 'tee' && look.state ? Math.max(-1, Math.min(1, look.state.sway)) * -4 * j.mirror : 0;
  const P0 = at(0.04, wa);
  P0.x += hemX;
  ctx.moveTo(P0.x, P0.y);
  // ein Körpertreffer drückt den Bauch kurz ein
  const dent = look.state?.dent ?? 0;
  const belly = at(0.3, wa + 2.5 + 6 * T.belly - 6 * dent);
  const chest = at(0.72, sh - 1 + 2 * m + 3.5 * T.chest);
  const mid = at(0.55, wa + 2 + 2.5 * T.belly - 3 * dent);
  ctx.quadraticCurveTo(belly.x, belly.y, mid.x, mid.y);
  ctx.quadraticCurveTo(chest.x, chest.y, at(0.9, sh * 0.82).x, at(0.9, sh * 0.82).y);
  const shF = at(1.02, sh * 0.6);
  const shB = at(1.02, -sh * 0.62);
  ctx.quadraticCurveTo(at(1.02, sh * 0.85).x, at(1.02, sh * 0.85).y, shF.x, shF.y);
  ctx.lineTo(shB.x, shB.y);
  ctx.quadraticCurveTo(at(1.0, -sh).x, at(1.0, -sh).y, at(0.82, -sh * 0.98).x, at(0.82, -sh * 0.98).y);
  const lat = at(0.55, -(wa + 3 + 3 * m));
  ctx.quadraticCurveTo(lat.x, lat.y, at(0.04, -wa).x + hemX, at(0.04, -wa).y);
  ctx.closePath();
  ctx.strokeStyle = p.topLine;
  ctx.lineWidth = LINE * 2;
  ctx.lineJoin = 'round';
  ctx.stroke();
  // Licht von oben: Kante an den Schultern, Kernschatten am Bauch, Rücklicht der Matte am Becken
  const g = ctx.createLinearGradient(at(1, 0).x, at(1, 0).y, j.pelvis.x, j.pelvis.y);
  for (const [o, c] of lightStops(p.top)) g.addColorStop(o, c);
  ctx.fillStyle = g;
  ctx.fill();
  const fold = shade(p.top, 0.72);
  if (o.top === 'singlet') {
    // Ausschnitt: Haut an der Brust, Träger
    ctx.beginPath();
    const a0 = at(0.98, sh * 0.5), a1 = at(0.76, sh * 0.55), a2 = at(0.98, -sh * 0.15);
    ctx.moveTo(a0.x, a0.y);
    ctx.quadraticCurveTo(a1.x, a1.y, a2.x, a2.y);
    ctx.closePath();
    ctx.fillStyle = p.skin;
    ctx.fill();
  }
  if (o.top === 'compression' || o.top === 'rashguard' || o.top === 'singlet') {
    // eng anliegend: Brust- und Bauchmuskeln zeichnen sich ab
    const lineC = shade(p.top, 0.62);
    crease(ctx, at(0.62, sh * 0.2), at(0.58, sh * 0.75), at(0.66, sh - 1 + 2 * m), lineC, 1.5);
    for (const t of [0.45, 0.33, 0.21]) crease(ctx, at(t, wa * 0.35), at(t - 0.015, wa * 0.75), at(t, wa + 1), lineC, 1.1);
    crease(ctx, at(0.6, -sh * 0.2), at(0.45, -sh * 0.5), at(0.3, -wa * 0.8), lineC, 1.1);
  } else {
    // T-Shirt: weiche Falten
    crease(ctx, at(0.2, -wa * 0.6), at(0.28, 0), at(0.18, wa * 0.7), fold, 1.4);
    crease(ctx, at(0.4, -sh * 0.5), at(0.5, -sh * 0.1), at(0.42, sh * 0.3), fold, 1.2);
  }
  if (T.chest > 0) crease(ctx, at(0.6, sh * 0.25), at(0.56, sh * 0.7), at(0.64, sh + 1.5), shade(p.top, 0.7), 1.3);
  if (T.belly > 0) crease(ctx, at(0.16, wa * 0.3), at(0.12, wa * 0.8), at(0.2, wa + 2 + 4 * T.belly), shade(p.top, 0.75), 1.2);
  const wet = look.sweat ?? 0;
  if (wet > 0.3) {
    // nasser Stoff: dunkle Flecken an Brust und Rücken
    const rotT = Math.atan2(u.y, u.x);
    for (const [t, k, rx, ry] of [[0.7, sh * 0.45, 9, 7], [0.55, -sh * 0.45, 11, 8], [0.42, 0, 6, 9]] as const) {
      oval(ctx, at(t, k), rx * (0.6 + wet * 0.5), ry * (0.6 + wet * 0.5), rotT);
      ctx.fillStyle = `rgba(0,0,0,${(wet - 0.3) * 0.22})`;
      ctx.fill();
    }
  }
  if (o.top === 'singlet') sheen(ctx, at(0.9, sh * 0.25), 6, 2, Math.atan2(u.y, u.x) + Math.PI / 2, look);
  sheen(ctx, lerp(j.neck, j.head, 0.3), 2, 4, Math.atan2(u.y, u.x), look, 0.8);
  if (o.top === 'rashguard') {
    limb(ctx, at(0.1, -wa * 0.95), at(0.9, -sh * 0.9), { w0: 4, wm: 4, w1: 4, mid: 0.5 }, { fill: p.accent, line: null });
  } else {
    // Kragen
    crease(ctx, at(0.98, sh * 0.45), at(0.9, 0), at(0.98, -sh * 0.3), p.accent, 3);
  }
  // Bund
  const bandColor = o.belt ? p.accent : o.bottom === 'singlet' ? p.top : shade(look.colors.bottomColor, 0.75);
  crease(ctx, at(0.08, wa + 1), at(0.06, 0), at(0.08, -wa - 1), bandColor, o.belt ? 6 : 4);
  if (o.belt && !look.state) {
    // ohne Zustand das alte Gürtelende (Gym, Stadt, Spind sehen aus wie bisher)
    const k = at(0.07, wa * 0.6);
    crease(ctx, k, at(0.0, wa * 0.9), at(-0.1, wa + 2), p.accent, 4);
  }
}

/** Gürtelknoten vorn am Bund; die Enden kommen nach dem vorderen Bein, damit sie davor hängen. */
function drawBeltTails(ctx: CanvasRenderingContext2D, j: Joints, look: FigureLook): void {
  if (!look.outfit.belt || !look.state) return;
  const W = widthsOf(look.outfit);
  const p = palette(look, false);
  const { d: u, n, len } = frame(j.pelvis, j.neck);
  const wa = 14.5 * (1 + (W.torso - 1) * 0.4) * torsoShape(look.outfit).waist;
  const k = { x: j.pelvis.x + u.x * len * 0.07 + n.x * j.mirror * wa * 0.7, y: j.pelvis.y + u.y * len * 0.07 + n.y * j.mirror * wa * 0.7 };
  // hängen nach unten (auch liegend) und schwingen gegen die Bewegung
  const sway = look.state?.sway ?? 0;
  const swing = look.state?.swing?.belt ?? 0;
  const [c1, e1] = beltTail(k, j.mirror, sway, swing);
  crease(ctx, k, c1, e1, p.accent, 4);
  const [c2, e2] = beltTail({ x: k.x - j.mirror * 3, y: k.y }, j.mirror, sway * 0.7, swing * 0.8);
  crease(ctx, k, c2, { x: e2.x, y: e2.y - 3 }, p.accent, 3.5);
  oval(ctx, k, 3.2, 2.6, 0);
  ctx.fillStyle = p.accent;
  ctx.fill();
}

/** Kopf, bei einem Kopftreffer entlang der Blickrichtung gestaucht und quer dazu gestreckt. */
function drawHead(ctx: CanvasRenderingContext2D, j: Joints, look: FigureLook): void {
  const sq = look.state?.squash ?? 0;
  if (Math.abs(sq) < 0.01) {
    drawHeadShape(ctx, j, look);
    return;
  }
  const a = (j.headAngle * Math.PI) / 180;
  const U = { x: Math.cos(a), y: Math.sin(a) };
  const F = { x: -U.y, y: U.x };
  const sf = 1 - 0.1 * sq;
  const su = 1 + 0.05 * sq;
  // M = sf·F·Fᵀ + su·U·Uᵀ, um den Kopfmittelpunkt
  const A = sf * F.x * F.x + su * U.x * U.x;
  const B = sf * F.x * F.y + su * U.x * U.y;
  const D = sf * F.y * F.y + su * U.y * U.y;
  const c = j.head;
  ctx.save();
  ctx.transform(A, B, B, D, c.x - (A * c.x + B * c.y), c.y - (B * c.x + D * c.y));
  drawHeadShape(ctx, j, look);
  ctx.restore();
}

function drawHeadShape(ctx: CanvasRenderingContext2D, j: Joints, look: FigureLook): void {
  const p = palette(look, false);
  const r = BONES.headR;
  const a = (j.headAngle * Math.PI) / 180;
  const U = { x: Math.cos(a), y: Math.sin(a) };
  // Blickrichtung: senkrecht zur Halsachse, nach vorn
  const face = j.mirror === 1 ? a + Math.PI / 2 : a - Math.PI / 2;
  const Fv = { x: Math.cos(face), y: Math.sin(face) };
  const at = (f: number, u: number): Vec => ({ x: j.head.x + Fv.x * f + U.x * u, y: j.head.y + Fv.y * f + U.y * u });
  const rot = Math.atan2(U.y, U.x);
  if (look.outfit.body === 'f' && !hasAccessory(look, 'bald')) drawPonytail(ctx, at(-r - 1, 3), Fv, look, p.hair);
  // Schädel und Kiefer als ein Umriss
  const shapes = (): void => {
    oval(ctx, at(-0.5, 1.5), r * 1.03, r * 0.98, rot);
    ctx.fill();
    ctx.stroke();
    oval(ctx, at(3.5, -5.5), r * 0.66, r * 0.72, rot);
    ctx.fill();
    ctx.stroke();
  };
  ctx.strokeStyle = p.skinLine;
  ctx.lineWidth = LINE * 2;
  ctx.fillStyle = p.skinLine;
  shapes();
  ctx.lineWidth = 0.01;
  ctx.strokeStyle = 'rgba(0,0,0,0)';
  const g = ctx.createLinearGradient(at(0, r).x, at(0, r).y, at(0, -r).x, at(0, -r).y);
  for (const [o, c] of lightStops(p.skin)) g.addColorStop(o, c);
  ctx.fillStyle = g;
  shapes();
  // Nase
  ctx.beginPath();
  const n0 = at(r * 0.88, 2.5), n1 = at(r + 3.5, -2.2), n2 = at(r * 0.92, -3.6);
  ctx.moveTo(n0.x, n0.y);
  ctx.lineTo(n1.x, n1.y);
  ctx.lineTo(n2.x, n2.y);
  ctx.closePath();
  ctx.fillStyle = p.skin;
  ctx.fill();
  ctx.strokeStyle = p.skinLine;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Wangenschatten unter dem Jochbein
  crease(ctx, at(4, -2.5), at(7.5, -5), at(10.5, -3.5), shade(p.skin, 0.84), 1.6);
  // Rötungen: Jochbein, Braue, bei viel Schaden Schwellung unter dem Auge
  // nach einem Kopftreffer leuchtet die Rötung kurz stärker auf
  const hurt = Math.min(1, (look.bruise ?? 0) + 0.3 * (look.state?.faceFlare ?? 0));
  if (hurt > 0.08) {
    const red = (al: number) => `rgba(160,30,40,${(al * Math.min(1, hurt * 1.4)).toFixed(3)})`;
    oval(ctx, at(7.5, -3), 3.6, 2.6, rot);
    ctx.fillStyle = red(0.4);
    ctx.fill();
    oval(ctx, at(9, 5.8), 3.2, 1.8, rot + Math.PI / 2);
    ctx.fillStyle = red(0.35);
    ctx.fill();
    if (hurt > 0.55) {
      oval(ctx, at(8.6, 0.2), 3.2, 1.6 + (hurt - 0.55) * 2.5, rot + Math.PI / 2);
      ctx.fillStyle = `rgba(85,40,95,${((hurt - 0.55) * 0.8).toFixed(3)})`;
      ctx.fill();
    }
  }
  // Cut: Riss über der Braue, Blut läuft an der Wange herunter
  const cut = look.cut ?? 0;
  if (cut > 0.02) {
    crease(ctx, at(6.2, 7.4), at(8.8, 8.4), at(11.4, 7.2), '#5a0a12', 1.3 + cut);
    ctx.beginPath();
    const a = at(9.6, 7);
    const b = at(11, 2 - 10 * cut);
    const c = at(10.2, -2 - 12 * cut);
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(b.x, b.y, c.x, c.y);
    ctx.strokeStyle = `rgba(150,12,22,${(0.45 + 0.45 * cut).toFixed(3)})`;
    ctx.lineWidth = 1 + 1.6 * cut;
    ctx.lineCap = 'round';
    ctx.stroke();
    if (cut > 0.5) {
      oval(ctx, c, 1.1 + cut, 1.4 + cut, rot);
      ctx.fillStyle = 'rgba(150,12,22,0.8)';
      ctx.fill();
    }
  }
  // Ausdruck (ohne Zustand: neutral wie immer)
  const fs = look.state ? faceShape(look.state) : null;
  const lid = fs?.lid ?? 0;
  // Auge: Weiß, Iris, Lid – das Lid senkt sich, ganz zu bleibt nur die Lidlinie
  const drop = 1.8 * lid;
  if (!fs?.closed) {
    const ry = 1.8 * (1 - lid * 0.8);
    oval(ctx, at(8.2, 2.4 - drop * 0.5), 2.9, ry, rot + Math.PI / 2);
    ctx.fillStyle = '#f3efe8';
    ctx.fill();
    oval(ctx, at(9.2, 2.3 - drop * 0.5), Math.min(1.5, ry), Math.min(1.5, ry), 0);
    ctx.fillStyle = '#2a1c14';
    ctx.fill();
  }
  crease(ctx, at(5.6, 3.4 - drop), at(8.4, 4.4 - drop * 1.2), at(11, 3.2 - drop), shade(p.skin, 0.55), fs?.closed ? 1.5 : 1.1);
  // Braue: äußeres Ende hinten, inneres an der Nase
  const bo = fs?.browOut ?? 0;
  const bi = fs?.browIn ?? 0;
  crease(ctx, at(4.8, 5.8 + bo), at(8.4, 7.3 + (bo + bi) / 2), at(12, 6 + bi), shade(p.hair, 0.9), 2.2);
  // Mund: offen (dunkel, Mundschutz oben) oder zusammengebissen (Mundschutz zwischen den Lippen)
  if (fs && fs.mouth > 0.1) {
    const ry = 0.6 + 2.4 * fs.mouth;
    const rx = 2.2 + 0.6 * fs.mouth;
    oval(ctx, at(9.2, -7.8 - ry * 0.4), rx, ry, rot + Math.PI / 2);
    ctx.fillStyle = '#3a1414';
    ctx.fill();
    if (look.mouthguard) {
      oval(ctx, at(9.4, -7.8 + 0.1), rx * 0.85, 0.55 + 0.4 * fs.mouth, rot + Math.PI / 2);
      ctx.fillStyle = look.mouthguard;
      ctx.fill();
    }
  } else if (fs?.teeth) {
    oval(ctx, at(9.2, -7.7), 2.4, 0.9, rot + Math.PI / 2);
    ctx.fillStyle = look.mouthguard ?? '#f4f1ea';
    ctx.fill();
    crease(ctx, at(7.2, -7.1), at(9.2, -6.9), at(11.2, -7.1), shade(p.skin, 0.55), 1.1);
    crease(ctx, at(7.2, -8.3), at(9.2, -8.5), at(11.2, -8.3), shade(p.skin, 0.55), 1.1);
  } else {
    crease(ctx, at(7.2, -7.6), at(9.2, -7.9), at(11.2, -7.4), shade(p.skin, 0.55), 1.3);
  }
  // Ohr
  oval(ctx, at(-4, -0.5), 2.6, 3.8, rot);
  ctx.fillStyle = shade(p.skin, 0.82);
  ctx.fill();
  crease(ctx, at(-4.6, 1.6), at(-3.2, -0.4), at(-4.4, -2.4), shade(p.skin, 0.62), 0.9);
  // Schweiß: Glanz auf Stirn und Wange, Tropfen an der Schläfe
  sheen(ctx, at(10.5, 9), 2.6, 1.2, rot + Math.PI / 2, look);
  sheen(ctx, at(6, -1.5), 1.8, 1.1, rot, look, 0.8);
  if ((look.sweat ?? 0) > 0.5) sheen(ctx, at(2, 4), 0.9, 1.5, rot, look, 1.6);
  // Haare: Volumen oben und hinten, Glanzlicht
  if (!hasAccessory(look, 'bald')) {
    ctx.beginPath();
    const front = at(r * 0.55, r * 0.78);
    ctx.moveTo(front.x, front.y);
    const top = at(-1, r + 3.5), back = at(-r - 2.5, 2), nape = at(-r + 1, -6);
    ctx.quadraticCurveTo(at(r * 0.4, r + 3.6).x, at(r * 0.4, r + 3.6).y, top.x, top.y);
    ctx.quadraticCurveTo(at(-r - 1, r + 1.5).x, at(-r - 1, r + 1.5).y, back.x, back.y);
    ctx.quadraticCurveTo(at(-r - 2.5, -3).x, at(-r - 2.5, -3).y, nape.x, nape.y);
    ctx.quadraticCurveTo(at(-4, 0).x, at(-4, 0).y, at(-2, r * 0.6).x, at(-2, r * 0.6).y);
    ctx.quadraticCurveTo(at(4, r * 0.55).x, at(4, r * 0.55).y, front.x, front.y);
    ctx.closePath();
    ctx.fillStyle = p.hair;
    ctx.fill();
    ctx.strokeStyle = shade(p.hair, 0.6);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    crease(ctx, at(-6, r + 0.5), at(-1, r + 2.6), at(4, r + 1), mix(p.hair, '#ffffff', 0.3), 1.6);
  }
}

/** Pferdeschwanz: hängt vom Hinterkopf nach unten (auch liegend) und schwingt gegen die Bewegung. */
function drawPonytail(ctx: CanvasRenderingContext2D, root: Vec, face: Vec, look: FigureLook, hair: string): void {
  const sway = Math.max(-1, Math.min(1, look.state?.sway ?? 0));
  const tip = { x: root.x - face.x * 7 - sway * 6, y: root.y + 21 };
  const c = { x: root.x - face.x * 9 - sway * 2, y: root.y + 6 };
  ctx.beginPath();
  ctx.moveTo(root.x - 3.5, root.y);
  ctx.quadraticCurveTo(c.x - 3, c.y, tip.x, tip.y);
  ctx.quadraticCurveTo(c.x + 4, c.y + 2, root.x + 3.5, root.y);
  ctx.closePath();
  ctx.fillStyle = hair;
  ctx.fill();
  ctx.strokeStyle = shade(hair, 0.6);
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Haargummi
  oval(ctx, { x: root.x - face.x * 1.5, y: root.y + 2 }, 2.6, 1.8, 0);
  ctx.fillStyle = shade(hair, 0.45);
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
    drawBeltTails(ctx, j, look);
    drawArm(ctx, j, true, look);
    drawAccessories(ctx, j, look, 'front');
  }
}

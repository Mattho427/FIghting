import { GYMS } from '../gyms/data';
import { STYLE_ORDER } from '../sim/styles';
import type { GymStyleId } from '../sim/types';

/** Ein Ort in der Stadt, vor dem man stehen und den man betreten kann. */
export type HubEntry = GymStyleId | 'underground' | 'home' | 'fitness';
export const HUB_ENTRIES: HubEntry[] = [...STYLE_ORDER, 'underground', 'home', 'fitness'];

/** Weltfläche in Pixeln (drei Bildschirme breit, drei hoch inkl. Straßen). */
export const WORLD_W = 3840;
export const WORLD_H = 2160;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Point {
  x: number;
  y: number;
}

export type DistrictId = 'hafen' | 'altstadt' | 'wohnviertel' | 'thaimarkt' | 'sportpark' | 'industrie';

/** Grenze zwischen linker und rechter Spalte, Grenzen der drei Reihen. */
export const COL = 2240;
export const ROW1 = 720;
export const ROW2 = 1440;

export const DISTRICTS: { id: DistrictId; name: string; rect: Rect; ground: string }[] = [
  { id: 'hafen', name: 'HAFEN', rect: { x: 0, y: 0, w: COL, h: ROW1 }, ground: '#2a2d31' },
  { id: 'altstadt', name: 'ALTSTADT', rect: { x: COL, y: 0, w: WORLD_W - COL, h: ROW1 }, ground: '#3a332c' },
  { id: 'wohnviertel', name: 'WOHNVIERTEL', rect: { x: 0, y: ROW1, w: COL, h: ROW2 - ROW1 }, ground: '#2f3130' },
  { id: 'thaimarkt', name: 'THAI-MARKT', rect: { x: COL, y: ROW1, w: WORLD_W - COL, h: ROW2 - ROW1 }, ground: '#3b2f27' },
  { id: 'sportpark', name: 'SPORTPARK', rect: { x: 0, y: ROW2, w: COL, h: WORLD_H - ROW2 }, ground: '#243127' },
  { id: 'industrie', name: 'INDUSTRIEGEBIET', rect: { x: COL, y: ROW2, w: WORLD_W - COL, h: WORLD_H - ROW2 }, ground: '#26272b' },
];

/** Straßen (frei von Gebäuden und Hindernissen): zwei Querstraßen, eine Längsstraße. */
export const STREETS: Rect[] = [
  { x: 0, y: ROW1 - 70, w: WORLD_W, h: 140 },
  { x: 0, y: ROW2 - 70, w: WORLD_W, h: 140 },
  { x: COL - 70, y: 0, w: 140, h: WORLD_H },
];

export interface Facade {
  wall: string;
  trim: string;
  /** Lichtfarbe als „r, g, b“ (für rgba). */
  light: string;
}

export interface Building {
  entry: HubEntry | null;
  /** Grundfläche am Boden. */
  rect: Rect;
  /** So hoch ragt die Front in der Zeichnung nach oben. */
  height: number;
  /** Tür an der Unterkante (Front zur Straße). */
  door: Point | null;
  sign: { text: string; color: string } | null;
  facade: Facade;
}

const FACADE: Record<HubEntry, Facade> = {
  boxing: { wall: '#3b2a22', trim: '#6d4c41', light: '255, 196, 110' },
  kickboxing: { wall: '#262c34', trim: '#455a64', light: '255, 64, 129' },
  muaythai: { wall: '#4a3524', trim: '#8d6340', light: '255, 150, 80' },
  wrestling: { wall: '#4a4f58', trim: '#78808a', light: '150, 200, 255' },
  judo: { wall: '#3a2a1e', trim: '#5d4030', light: '255, 220, 160' },
  bjj: { wall: '#3d4448', trim: '#66bb6a', light: '170, 240, 170' },
  karate: { wall: '#4b3d30', trim: '#8d6e4a', light: '255, 120, 110' },
  underground: { wall: '#1a1416', trim: '#3a1f22', light: '229, 57, 53' },
  home: { wall: '#3a3431', trim: '#6d5f57', light: '255, 214, 150' },
  fitness: { wall: '#2b3035', trim: '#90a4ae', light: '120, 220, 255' },
};

function signOf(e: HubEntry): { text: string; color: string } {
  if (e === 'underground') return { text: 'UNDERGROUND', color: '#e53935' };
  if (e === 'home') return { text: 'ZUHAUSE', color: '#ffcc80' };
  if (e === 'fitness') return { text: 'EISENWERK', color: '#4fc3f7' };
  return { text: GYMS[e].sign.text, color: GYMS[e].sign.color };
}

function door(entry: HubEntry, x: number, y: number, w: number, h: number, height: number): Building {
  return { entry, rect: { x, y, w, h }, height, door: { x: x + w / 2, y: y + h }, sign: signOf(entry), facade: FACADE[entry] };
}

function house(x: number, y: number, w: number, h: number, height: number, wall: string, trim: string,
  sign: { text: string; color: string } | null = null): Building {
  return { entry: null, rect: { x, y, w, h }, height, door: null, sign, facade: { wall, trim, light: '255, 214, 150' } };
}

export const BUILDINGS: Building[] = [
  // Hafen
  door('boxing', 700, 360, 360, 220, 170),
  door('kickboxing', 1400, 340, 440, 240, 150),
  house(1900, 360, 200, 200, 150, '#33302d', '#56504a'),
  // Altstadt
  door('judo', 2420, 160, 380, 300, 170),
  door('karate', 3300, 260, 380, 260, 180),
  house(2880, 90, 340, 180, 150, '#4a3a2e', '#6d5848'),
  house(3420, 40, 300, 130, 120, '#4f4033', '#7a644e'),
  // Wohnviertel
  door('home', 300, 980, 320, 260, 170),
  house(700, 1000, 260, 220, 190, '#3d3a44', '#5c5866'),
  house(1000, 980, 260, 220, 160, '#44393a', '#665557'),
  house(1340, 960, 160, 120, 110, '#2e3b46', '#4a6070', { text: 'KIOSK', color: '#ffd54f' }),
  // Thai-Markt
  door('muaythai', 3200, 980, 440, 280, 180),
  house(2400, 1200, 300, 120, 130, '#4a3a2a', '#7a5a3a'),
  // Sportpark
  door('wrestling', 260, 1710, 480, 300, 190),
  door('bjj', 1000, 1700, 380, 260, 170),
  // Industrie (gleich neben dem Sportpark)
  door('fitness', 2420, 1730, 420, 250, 210),
  door('underground', 3080, 1710, 460, 280, 190),
];

/** Feste Hindernisse außer Gebäuden. */
export const SOLIDS: Rect[] = [
  // Hafenbecken mit Kaimauer
  { x: 0, y: 0, w: COL - 70, h: 180 },
  // Container
  { x: 150, y: 300, w: 180, h: 70 },
  { x: 150, y: 390, w: 180, h: 70 },
  { x: 400, y: 330, w: 70, h: 160 },
  // Brunnen in der Altstadt
  { x: 2990, y: 385, w: 80, h: 60 },
  // Garküchen
  { x: 2420, y: 900, w: 140, h: 70 },
  { x: 2620, y: 900, w: 140, h: 70 },
  { x: 2820, y: 900, w: 140, h: 70 },
  // Zaun am Sportplatz (mit Lücken)
  { x: 1560, y: 1590, w: 240, h: 12 },
  { x: 1900, y: 1590, w: 220, h: 12 },
  // Paletten und Zaun im Industriegebiet
  { x: 2950, y: 1700, w: 80, h: 60 },
  { x: 2950, y: 1780, w: 80, h: 60 },
  { x: 2400, y: 2146, w: 1300, h: 14 },
  { x: 3640, y: 1660, w: 170, h: 70 },
];

export interface Car {
  rect: Rect;
  color: string;
  /** Längs zur Straße: waagrecht ('h') oder senkrecht ('v'). */
  dir: 'h' | 'v';
}

const CAR_COLORS = ['#8e2b20', '#1f4d6b', '#cfd2d6', '#2b2b2e', '#6b7a3a', '#a8742a', '#4a5a6a'];

/** Geparkte Autos am oberen Bordstein der Querstraßen und am linken Rand der Längsstraße (feste Hindernisse), nie in der Laufbahn vor einer Tür. */
export const CARS: Car[] = [
  ...[300, 1150, 1360, 1900, 2800, 3150, 3620].map((x, i) => ({ rect: { x, y: ROW1 - 68, w: 96, h: 28 }, color: CAR_COLORS[i % 7], dir: 'h' as const })),
  ...[700, 1100, 1500, 1880, 2560, 3000, 3600].map((x, i) => ({ rect: { x, y: ROW2 - 68, w: 96, h: 28 }, color: CAR_COLORS[(i + 3) % 7], dir: 'h' as const })),
  ...[380, 1000, 1800].map((y, i) => ({ rect: { x: COL - 68, y, w: 28, h: 96 }, color: CAR_COLORS[(i + 5) % 7], dir: 'v' as const })),
];

export type DecorKind = 'lamp' | 'tree' | 'bench' | 'crate' | 'stall' | 'container' | 'fountain' | 'crane' | 'floodlight' | 'lights';

export const DECOR: { kind: DecorKind; x: number; y: number }[] = [
  // Laternen entlang der Straßen
  ...[200, 620, 1100, 1580, 2060, 2440, 2900, 3360, 3740].map((x) => ({ kind: 'lamp' as const, x, y: ROW1 - 78 })),
  ...[200, 620, 1100, 1580, 2060, 2440, 2900, 3360, 3740].map((x) => ({ kind: 'lamp' as const, x, y: ROW2 - 78 })),
  ...[240, 1000, 1700].map((y) => ({ kind: 'lamp' as const, x: COL + 82, y })),
  // Hafen
  { kind: 'crane', x: 560, y: 186 },
  { kind: 'crane', x: 1280, y: 186 },
  { kind: 'crate', x: 1180, y: 470 },
  // Altstadt
  { kind: 'fountain', x: 3030, y: 445 },
  { kind: 'bench', x: 2900, y: 560 },
  { kind: 'bench', x: 3160, y: 560 },
  // Wohnviertel / Park
  ...[[1660, 900], [1820, 860], [2000, 920], [1680, 1240], [2040, 1260], [1900, 1320]].map(([x, y]) => ({ kind: 'tree' as const, x, y })),
  { kind: 'bench', x: 1760, y: 1180 },
  // Thai-Markt
  { kind: 'stall', x: 2490, y: 970 },
  { kind: 'stall', x: 2690, y: 970 },
  { kind: 'stall', x: 2890, y: 970 },
  { kind: 'lights', x: 2700, y: 860 },
  { kind: 'lights', x: 3000, y: 1260 },
  // Sportpark
  { kind: 'floodlight', x: 1580, y: 1700 },
  { kind: 'floodlight', x: 2100, y: 1700 },
  { kind: 'floodlight', x: 1580, y: 2060 },
  { kind: 'floodlight', x: 2100, y: 2060 },
  // Industrie
  { kind: 'crate', x: 2900, y: 1990 },
];

export type SpotId = 'kiosk' | 'brunnen' | 'garkueche' | 'kai' | 'underground' | 'sportpark';

/** Treffpunkte, an denen Gegner herumhängen (nie in einem Tür-Bereich). */
export const SPOTS: Record<SpotId, Point> = {
  kiosk: { x: 1420, y: 1130 },
  brunnen: { x: 3030, y: 500 },
  garkueche: { x: 2690, y: 1020 },
  kai: { x: 1250, y: 225 },
  underground: { x: 3430, y: 2032 },
  sportpark: { x: 1840, y: 1760 },
};

/** Runden der Passanten (geschlossene Wege, nur über freie Flächen). */
export const PATHS: Point[][] = [
  [{ x: 100, y: 700 }, { x: 2100, y: 700 }, { x: 2100, y: 750 }, { x: 100, y: 750 }],
  [{ x: 100, y: 1420 }, { x: 2100, y: 1420 }, { x: 2100, y: 1470 }, { x: 100, y: 1470 }],
  [{ x: 2220, y: 100 }, { x: 2260, y: 100 }, { x: 2260, y: 2100 }, { x: 2220, y: 2100 }],
  [{ x: 2400, y: 710 }, { x: 3750, y: 710 }, { x: 3750, y: 760 }, { x: 2400, y: 760 }],
  [{ x: 2400, y: 1430 }, { x: 3750, y: 1430 }, { x: 3750, y: 1480 }, { x: 2400, y: 1480 }],
  [{ x: 1650, y: 1000 }, { x: 2050, y: 1000 }, { x: 2050, y: 1300 }, { x: 1650, y: 1300 }],
  [{ x: 300, y: 215 }, { x: 2100, y: 215 }, { x: 2100, y: 235 }, { x: 300, y: 235 }],
  [{ x: 2900, y: 330 }, { x: 3160, y: 330 }, { x: 3160, y: 520 }, { x: 2900, y: 520 }],
];

/** Plätze der Katze (sie sitzt jeden Tag woanders). */
export const CAT_SPOTS: Point[] = [
  { x: 1580, y: 1110 }, { x: 2960, y: 480 }, { x: 240, y: 480 }, { x: 3600, y: 1180 }, { x: 860, y: 1950 }, { x: 2560, y: 1900 },
];

export function buildingOf(e: HubEntry): Building {
  const b = BUILDINGS.find((x) => x.entry === e);
  if (!b) throw new Error(`Kein Gebäude für ${e}`);
  return b;
}

let cache: Rect[] | null = null;

/** Alles, wodurch man nicht laufen kann: Gebäude, feste Hindernisse und geparkte Autos. */
export function obstacles(): Rect[] {
  return (cache ??= [...BUILDINGS.map((b) => b.rect), ...SOLIDS, ...CARS.map((c) => c.rect)]);
}

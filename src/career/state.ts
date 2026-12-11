import { ROSTER } from './roster';

/** ID des eigenen Kämpfers in der Rangliste. */
export const PLAYER = 'du';
export const WEEKDAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
/** Samstag ist Kampfabend. */
export const FIGHT_DAY = 5;

export interface Offer {
  opponent: string;
  mainEvent: boolean;
  /** Du bist Außenseiter (der Gegner ist stärker). */
  underdog: boolean;
  rival: boolean;
  rematch: boolean;
}

export interface CareerState {
  seed: number;
  /** Tag 0 = Montag der ersten Woche. */
  day: number;
  energy: number;
  /** Obergrenzen der Energie nach den nächsten Nächten (Erholung nach Kämpfen). */
  recovery: number[];
  fame: number;
  respect: number;
  /** 13 IDs, Index 0 = Platz 1 (Champion); enthält PLAYER. */
  ladder: string[];
  offers: Offer[];
  offersWeek: number;
  booked: Offer | null;
  /** Letzte Woche, deren Kampfabend schon ausgewertet ist. */
  nightDoneWeek: number;
  /** Letzte Woche mit eigenem Kampf (−1 = noch nie). */
  lastFightWeek: number;
  record: { wins: number; losses: number; draws: number };
  met: Record<string, { wins: number; losses: number }>;
  /** Revanche-Sperren: frühestens ab untilDay und nach 3 Einheiten. */
  blocks: Record<string, { untilDay: number; units: number }>;
  news: string[];
}

export function createCareer(seed: number): CareerState {
  return {
    seed: seed >>> 0 || 1, day: 0, energy: 100, recovery: [], fame: 0, respect: 0,
    ladder: [...ROSTER].sort((a, b) => a.startPlace - b.startPlace).map((o) => o.id).concat(PLAYER),
    offers: [], offersWeek: -1, booked: null, nightDoneWeek: -1, lastFightWeek: -1,
    record: { wins: 0, losses: 0, draws: 0 }, met: {}, blocks: {}, news: [],
  };
}

export const weekOf = (c: CareerState): number => Math.floor(c.day / 7);
export const weekdayOf = (c: CareerState): number => c.day % 7;

/** Platz (1-basiert) eines Kämpfers in der Rangliste. */
export function placeOf(c: CareerState, id: string): number {
  return c.ladder.indexOf(id) + 1;
}

/** Fester Zahlen-Samen aus einem Text (FNV-1a). */
export function hashSeed(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0 || 1;
}

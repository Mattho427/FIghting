import type { FighterProfile } from '../progress/types';
import { weekOf } from './state';

export interface Bout {
  a: string;
  b: string;
  winner?: string;
  method?: string;
}

/** Wertet die Hintergrundkämpfe des Kampfabends dieser Woche aus (nur einmal pro Woche). */
export function resolveNight(p: FighterProfile, _skipIds: string[] | null): Bout[] {
  const c = p.career;
  if (c.nightDoneWeek >= weekOf(c)) return [];
  c.nightDoneWeek = weekOf(c);
  return [];
}

export function boutText(b: Bout): string {
  return `${b.a} – ${b.b}`;
}

/** Spruch des Rivalen für die Morgenmeldung. */
export function rivalNews(_p: FighterProfile): string | null {
  return null;
}

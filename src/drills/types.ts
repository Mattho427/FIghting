import type { Intent } from '../core/input';
import type { Match } from '../sim/types';

export type DrillId =
  | 'pads'
  | 'evade'
  | 'counter'
  | 'inout'
  | 'thaiPads'
  | 'kickPads'
  | 'clinchKnees'
  | 'throws'
  | 'shootTiming'
  | 'sprawl'
  | 'positions'
  | 'osaekomi'
  | 'subChain'
  | 'counterKick';

export type PressKey = 'light' | 'heavy' | 'kick' | 'grab' | 'block';

/** Sätze eines Trainers, nach Anlass. */
export interface TrainerLines {
  greet: string[];
  praise: string[];
  scold: string[];
  rankUp: string[];
  locked: string[];
  quick: string[];
}

/**
 * Ansage des Trainers: welche Taste (mit ↓ oder zum Gegner?) im Fenster [opensAt, closesAt] (Übungs-Ticks).
 * `key: 'block'` ist eine Abwehr-Ansage: mit `down` ducken, sonst rausgehen oder blocken.
 */
export interface DrillCall {
  text: string;
  key: PressKey;
  down?: boolean;
  /** Dabei auf den Gegner zu laufen (Shoot). In Übungen steht der Partner rechts. */
  toward?: boolean;
  opensAt: number;
  closesAt: number;
}

export interface DrillResult {
  quality: number;
  stars: 1 | 2 | 3 | 4 | 5;
  hits: number;
  misses: number;
  extras: number;
}

export interface Drill {
  readonly id: DrillId;
  readonly match: Match;
  tick: number;
  done: boolean;
  call: DrillCall | null;
  trainerLine: string | null;
  readonly hits: number;
  readonly misses: number;
  /** Höchstdauer in Ticks (für die Zeitleiste). */
  readonly limit: number;
  step(i: Intent): void;
  result(): DrillResult;
}

export function stars(q: number): 1 | 2 | 3 | 4 | 5 {
  if (q >= 0.9) return 5;
  if (q >= 0.7) return 4;
  if (q >= 0.5) return 3;
  if (q >= 0.3) return 2;
  return 1;
}

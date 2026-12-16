import { random } from '../core/rng';
import { readKey, writeKey, type KeyValue } from '../core/kv';
import { FIGHT_STYLES } from '../sim/styles';
import type { StyleId } from '../sim/types';

export const SURVIVAL_BEST = 'underground-fight.survival-best';
/** Zwischen zwei Kämpfen kommt so viel Leben zurück. */
export const SURVIVAL_HEAL = 25;

/** Der nächste Gegner nach `wins` Siegen: jeder Sieg macht ihn stärker und schneller. */
export function survivalFoe(wins: number, seed: number): { style: StyleId; strength: number; reaction: number; female: boolean } {
  const rng = { seed: seed * 613 + wins * 37 + 1 };
  return {
    style: FIGHT_STYLES[Math.floor(random(rng) * FIGHT_STYLES.length)],
    female: random({ seed: seed * 271 + wins * 53 + 9 }) < 0.5,
    strength: Math.min(1.15, 0.75 + 0.05 * wins),
    reaction: Math.max(8, 16 - wins),
  };
}

/** Leben für den nächsten Kampf. */
export function carryHealth(h: number): number {
  return Math.min(100, Math.max(0, h) + SURVIVAL_HEAL);
}

export function readBest(kv: KeyValue | null): number {
  const n = Number(readKey(kv, SURVIVAL_BEST));
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

export function writeBest(kv: KeyValue | null, wins: number): void {
  if (wins > readBest(kv)) writeKey(kv, SURVIVAL_BEST, String(wins));
}

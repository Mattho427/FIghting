import type { FighterProfile } from '../progress/types';
import { opponentById } from './roster';
import type { CareerState } from './state';

/** Gewicht ohne Muskeln (kg); Muskeln aus dem Fitnessstudio machen schwerer. */
export const BASE_WEIGHT = 75;
/** Höchstens so viel Wasser lässt sich ausschwitzen (kg). */
export const MAX_WATER = 5;
/** Jede Trainingseinheit schwitzt so viel aus (kg). */
export const TRAINING_SWEAT = 0.3;
/** Sauna im Fitnessstudio: Wasser (kg) und Energie. */
export const SAUNA_WATER = 1.5;
export const SAUNA_ENERGY = 15;
/** Knapp essen: so viel weniger je Nacht, und morgens höchstens so viel Energie. */
export const DIET_LOSS = 0.35;
export const DIET_ENERGY = 85;
/** Normal essen: so schnell geht es zurück zum natürlichen Gewicht. */
const GAIN_PER_NIGHT = 0.3;
const LOSS_PER_NIGHT = 0.15;
/** Über Nacht kommt so viel vom ausgeschwitzten Wasser zurück. */
const REFILL = 0.75;

const r2 = (v: number) => Math.round(v * 100) / 100;

/** Natürliches Gewicht des eigenen Kämpfers (kg). */
export function naturalWeight(p: FighterProfile): number {
  return r2(BASE_WEIGHT + p.fitness.muscle / 10);
}

/** Was die Waage gerade zeigt (kg). */
export function scaleWeight(c: CareerState): number {
  return r2(c.weight - c.water);
}

/** Wasser ausschwitzen (Training, Sauna). */
export function sweat(c: CareerState, kg: number): void {
  c.water = r2(Math.min(MAX_WATER, c.water + kg));
}

/** Sauna: schwitzt Wasser aus, kostet Energie, zählt nicht als Training. */
export function sauna(p: FighterProfile): void {
  const c = p.career;
  c.energy = Math.max(0, c.energy - SAUNA_ENERGY);
  c.fresh = false;
  sweat(c, SAUNA_WATER);
}

/** Eine Nacht: essen (knapp oder normal) und trinken. `drankAll`: nach dem Wiegen kommt alles Wasser zurück. */
export function nightWeight(p: FighterProfile, drankAll = false): void {
  const c = p.career;
  if (c.diet) c.weight = r2(c.weight - DIET_LOSS);
  else {
    const d = naturalWeight(p) - c.weight;
    c.weight = r2(c.weight + Math.max(-LOSS_PER_NIGHT, Math.min(GAIN_PER_NIGHT, d)));
  }
  c.water = drankAll ? 0 : r2(c.water * (1 - REFILL));
}

/** Morgens: wer knapp isst, hat weniger Energie. */
export function dietEnergy(c: CareerState): void {
  if (c.diet) c.energy = Math.min(c.energy, DIET_ENERGY);
}

/** Das Limit, das der Veranstalter für einen Kampf verlangt (kg, auf 0,5 gerundet). */
export function offerLimit(p: FighterProfile, opponent: string): number {
  const me = naturalWeight(p);
  const opp = opponentById(opponent)?.weight ?? me;
  const raw = Math.max(me - 4, Math.min(me + 3, (opp + me) / 2 - 2));
  return Math.round(raw * 2) / 2;
}

/** Alte Spielstände: fehlendes Gewicht und Limits ergänzen (nach dem Laden von Karriere und Fitness). */
export function repairWeight(p: FighterProfile): void {
  const c = p.career;
  if (!(c.weight > 0)) c.weight = naturalWeight(p);
  for (const o of c.offers) if (!(o.limit > 0)) o.limit = offerLimit(p, o.opponent);
  if (c.booked && !(c.booked.limit > 0)) c.booked.limit = offerLimit(p, c.booked.opponent);
}

import { energyFactor, spendEnergy } from '../career/week';
import { TRAINING_SWEAT, sweat } from '../career/weight';
import type { FighterProfile } from '../progress/types';
import type { FitnessKind } from './sessions';

/** Energie je Einheit im Studio. */
export const FITNESS_ENERGY = 25;
/** Bis hierhin bringt das Studio Kraft und Kondition; mehr gibt es nur im Kampfstil-Training. */
export const FITNESS_CAP = 85;
const RATE = 0.1;
const MUSCLE_PER_SESSION = 6;
/** Ab so vielen Tagen ohne Krafttraining bauen die Muskeln ab … */
const DECAY_AFTER = 7;
/** … um so viele Punkte pro Aufwachen. */
const DECAY_PER_DAY = 2;

export interface FitnessGain {
  power: number;
  cardio: number;
  muscle: number;
  factor: number;
}

const round2 = (v: number) => Math.round(v * 100) / 100;

/** Rechnet eine Einheit im Studio ein (verändert p): Energie, Ertrag, Revanche-Einheit. quality 0..1. */
export function trainFitness(p: FighterProfile, kind: FitnessKind, quality: number): FitnessGain {
  const c = p.career;
  const q = Math.max(0, Math.min(1, quality));
  const factor = energyFactor(c.energy);
  spendEnergy(c, FITNESS_ENERGY);
  sweat(c, TRAINING_SWEAT);
  if (factor === 1) for (const b of Object.values(c.blocks)) b.units += 1;
  const gain: FitnessGain = { power: 0, cardio: 0, muscle: 0, factor };
  const stat = kind === 'lift' ? 'power' : 'cardio';
  const room = FITNESS_CAP - p.stats[stat];
  if (room > 0) {
    gain[stat] = round2(room * RATE * q * factor);
    p.stats[stat] = round2(p.stats[stat] + gain[stat]);
  }
  if (kind === 'lift') {
    const before = p.fitness.muscle;
    p.fitness.muscle = Math.min(100, round2(before + MUSCLE_PER_SESSION * q * factor));
    gain.muscle = round2(p.fitness.muscle - before);
    p.fitness.lastLiftDay = c.day;
  }
  return gain;
}

/** Beim Aufwachen: nach 7 Tagen ohne Krafttraining schwinden die Muskeln. Gibt den Verlust zurück. */
export function decayMuscle(p: FighterProfile): number {
  if (p.career.day - p.fitness.lastLiftDay < DECAY_AFTER) return 0;
  const before = p.fitness.muscle;
  p.fitness.muscle = Math.max(0, round2(before - DECAY_PER_DAY));
  return round2(before - p.fitness.muscle);
}

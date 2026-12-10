import type { StyleDef } from '../sim/types';
import type { DrillFactory } from './base';
import { GRAPPLING_DRILLS } from './grappling';
import { STRIKING_DRILLS } from './striking';
import type { Drill, DrillId, TrainerLines } from './types';

const REGISTRY: Partial<Record<DrillId, DrillFactory>> = { ...STRIKING_DRILLS, ...GRAPPLING_DRILLS };

/** Startet eine Übung: Spieler (Seite 0) gegen Trainer oder Partner (Seite 1, per Skript). */
export function createDrill(id: DrillId, player: StyleDef, partner: StyleDef, seed: number, lines: TrainerLines): Drill {
  const make = REGISTRY[id];
  if (!make) throw new Error(`Unbekannte Übung: ${id}`);
  return make(player, partner, seed, lines);
}

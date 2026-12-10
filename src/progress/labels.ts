import type { StyleStats } from '../sim/types';

/** Deutsche Namen der Werte (Spind, Ergebnisse, Schnelltraining). */
export const STAT_LABELS: Record<keyof StyleStats, string> = {
  power: 'Schlagkraft',
  speed: 'Tempo',
  footwork: 'Beinarbeit',
  headMovement: 'Kopfbewegung',
  clinch: 'Clinch',
  takedown: 'Takedown',
  tdDefense: 'Takedown-Abwehr',
  throws: 'Würfe',
  groundOffense: 'Bodenangriff',
  groundDefense: 'Bodenverteidigung',
  submissions: 'Submissions',
  cardio: 'Kondition',
};

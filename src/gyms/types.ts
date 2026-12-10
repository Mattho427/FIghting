import type { DrillId, TrainerLines } from '../drills/types';
import type { FigureLook } from '../render/figure';
import type { StyleId } from '../sim/types';

export interface GymDef {
  id: StyleId;
  name: string;
  trainer: { name: string; look: FigureLook; lines: TrainerLines };
  drills: [DrillId, DrillId];
  sign: { text: string; color: string };
}

import type { CareerState } from '../career/state';
import type { BottomGarment, GymStyleId, MoveDef, StyleId, StyleStats, SubFamily, TakedownDef, TopGarment } from '../sim/types';

/** Tasten-Platz einer Technik (wie im Kampf). */
export type SlotId = 'j' | 'k' | 'l' | 'downK' | 'downL' | 'clinchJ' | 'clinchK' | 'clinchL' | 'shoot' | 'clinchTakedown' | 'pullGuard';

export interface TechniqueDef {
  /** `${style}.${slot}` bzw. `${style}.sub.${family}` */
  id: string;
  style: StyleId;
  rank: number;
  slot: SlotId | 'sub';
  name: string;
  move?: MoveDef;
  takedown?: TakedownDef;
  sub?: SubFamily;
}

export interface Appearance {
  skin: string;
  hair: string;
  top: TopGarment;
  bottom: BottomGarment;
  topColor: string;
  bottomColor: string;
  accent: string;
  belt?: boolean;
  armbands?: boolean;
  /** Kämpfer ('m') oder Kämpferin ('f'); alte Stände ohne Angabe sind Kämpfer. */
  body?: 'm' | 'f';
}

export interface GymProgress {
  rank: number;
  xp: number;
}

export interface FighterProfile {
  version: 2;
  id: string;
  name: string;
  baseStyle: GymStyleId;
  appearance: Appearance;
  stats: StyleStats;
  ranks: Partial<Record<StyleId, GymProgress>>;
  /** Gelernte Technik-IDs. */
  known: string[];
  /** Belegung der Tasten-Plätze mit Technik-IDs. */
  loadout: Partial<Record<SlotId, string | null>>;
  /** Eingeschaltete Submissions (nur gelernte wirken). */
  subs: SubFamily[];
  /** Gyms, in denen seit der letzten echten Einheit schon schnell trainiert wurde. */
  quickUsed?: Partial<Record<StyleId, boolean>>;
  /** Karriere: Tage, Energie, Rangliste, Bekanntheit, Respekt. */
  career: CareerState;
  /** Fitnessstudio: Muskeln und letzter Tag mit Krafttraining. */
  fitness: FitnessState;
}

export interface FitnessState {
  /** 0..100: macht die Figur breiter, Schläge härter und kostet mehr Ausdauer. */
  muscle: number;
  lastLiftDay: number;
}

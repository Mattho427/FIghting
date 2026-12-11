import { STYLES } from '../sim/styles';
import type { StyleId, StyleStats } from '../sim/types';
import { fillLoadout } from './profile';
import { techniquesOf } from './techniques';
import type { FighterProfile, TechniqueDef } from './types';

export type StatKey = keyof StyleStats;
export type SessionKind = 'drill' | 'sparring' | 'quick';

export interface SessionResult {
  xp: number;
  gains: Partial<Record<StatKey, number>>;
  rankUp: number | null;
  learned: TechniqueDef[];
}

/** EP, ab denen Rang 0..5 erreicht ist. */
export const RANK_XP = [0, 0, 120, 300, 600, 1000];
export const MAX_RANK = 5;
const RATE: Record<SessionKind, number> = { drill: 0.1, sparring: 0.12, quick: 0.04 };

const BELTS_BJJ = ['Weißgurt', 'Blaugurt', 'Lilagurt', 'Braungurt', 'Schwarzgurt'];
const BELTS_KYU = ['Weißgurt', 'Gelbgurt', 'Grüngurt', 'Braungurt', 'Schwarzgurt'];
const LEVELS = ['Neuling', 'Amateur', 'Fortgeschritten', 'Wettkämpfer', 'Meister'];

export function rankName(gym: StyleId, rank: number): string {
  if (rank < 1) return 'Noch nie trainiert';
  const names = gym === 'bjj' ? BELTS_BJJ : gym === 'judo' || gym === 'karate' ? BELTS_KYU : LEVELS;
  return names[Math.min(MAX_RANK, rank) - 1];
}

/** Werte, die ein Gym trainiert: die Stärken seines Stils (≥ 60) und immer die Kondition. */
export function trainedStats(gym: StyleId): StatKey[] {
  const s = STYLES[gym].stats;
  return (Object.keys(s) as StatKey[]).filter((k) => s[k] >= 60 || k === 'cardio');
}

export function capFactor(rank: number): number {
  return rank < 1 ? 0 : 0.4 + 0.12 * Math.min(MAX_RANK, rank);
}

/** Höchstwert, den Training für diesen Wert erlaubt (nie unter dem aktuellen Wert, höchstens 100). */
export function statCap(p: FighterProfile, stat: StatKey): number {
  let cap = 0;
  for (const [gym, prog] of Object.entries(p.ranks) as [StyleId, { rank: number }][]) {
    if (!prog || prog.rank < 1 || !trainedStats(gym).includes(stat)) continue;
    cap = Math.max(cap, Math.round(STYLES[gym].stats[stat] * capFactor(prog.rank)));
  }
  return Math.min(100, Math.max(cap, p.stats[stat]));
}

function learnUpTo(p: FighterProfile, gym: StyleId, rank: number): TechniqueDef[] {
  const fresh = techniquesOf(gym, rank).filter((t) => !p.known.includes(t.id));
  p.known.push(...fresh.map((t) => t.id));
  fillLoadout(p, fresh);
  return fresh;
}

/** Erster Besuch eines Gyms: Rang 1 und dessen Grundtechniken. */
export function visitGym(p: FighterProfile, gym: StyleId): TechniqueDef[] {
  const prog = p.ranks[gym];
  if (prog && prog.rank >= 1) return [];
  p.ranks[gym] = { rank: 1, xp: prog?.xp ?? 0 };
  return learnUpTo(p, gym, 1);
}

export function canQuickTrain(p: FighterProfile, gym: StyleId): boolean {
  return !p.quickUsed?.[gym];
}

/** Rechnet eine Trainingseinheit ins Profil ein (verändert p). quality 0..1; factor < 1 bei Müdigkeit. */
export function applySession(p: FighterProfile, gym: StyleId, kind: SessionKind, quality: number, focus?: StatKey, factor = 1): SessionResult {
  const learned = visitGym(p, gym);
  const q = Math.max(0, Math.min(1, quality));
  if (kind === 'quick' && !canQuickTrain(p, gym)) return { xp: 0, gains: {}, rankUp: null, learned };
  const gains: Partial<Record<StatKey, number>> = {};
  const stats = kind === 'quick' && focus ? [focus] : trainedStats(gym);
  const rate = RATE[kind] * (kind === 'quick' && focus ? 2 : 1);
  for (const k of stats) {
    const room = statCap(p, k) - p.stats[k];
    const g = Math.round(Math.max(0, room) * rate * q * factor * 100) / 100;
    if (g > 0) {
      gains[k] = g;
      p.stats[k] = Math.min(100, Math.round((p.stats[k] + g) * 100) / 100);
    }
  }
  const raw = kind === 'drill' ? Math.round(10 + 40 * q) : kind === 'sparring' ? Math.round(15 + 55 * q) : 20;
  const xp = Math.round(raw * factor);
  const prog = p.ranks[gym]!;
  prog.xp += xp;
  let rankUp: number | null = null;
  while (prog.rank < MAX_RANK && prog.xp >= RANK_XP[prog.rank + 1]) {
    prog.rank++;
    rankUp = prog.rank;
  }
  if (rankUp) learned.push(...learnUpTo(p, gym, rankUp));
  p.quickUsed = { ...p.quickUsed, [gym]: kind === 'quick' };
  return { xp, gains, rankUp, learned };
}

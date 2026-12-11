import { buildStyle, createProfile, fillLoadout } from '../progress/profile';
import { TECHNIQUES, techniqueById, techniquesOf } from '../progress/techniques';
import { scaleStyle } from '../sim/scale';
import { STYLES } from '../sim/styles';
import type { StyleDef, StyleStats } from '../sim/types';
import type { OpponentDef } from './roster';

const BASE = 0.55;
const GROWTH = 0.005;
const RIVAL_GROWTH = 0.015;

/** Anteil der vollen Werte: Startplatz 12 → 0.55, Platz 1 → 1.0, jede Woche etwas mehr (höchstens 1). */
export function opponentStrength(o: OpponentDef, week: number): number {
  const start = BASE + ((12 - o.startPlace) / 11) * (1 - BASE);
  return Math.min(1, start + (o.rival ? RIVAL_GROWTH : GROWTH) * Math.max(0, week));
}

/** KI-Reaktionszeit in Ticks: 20 bei Stärke 0.55, 10 bei 1.0. */
export function opponentReaction(strength: number): number {
  const r = Math.round(20 - ((strength - BASE) / (1 - BASE)) * 10);
  return Math.max(10, Math.min(20, r));
}

/** Mittelwert aller Kampfwerte. */
export function styleRating(s: StyleDef | StyleStats): number {
  const stats = 'stats' in s ? (s as StyleDef).stats : (s as StyleStats);
  const v = Object.values(stats) as number[];
  return v.reduce((a, b) => a + b, 0) / v.length;
}

/** Volle Werte eines Gegners: Grundstil plus persönliche Stärken (höchstens 100). */
export function opponentFullStats(o: OpponentDef): StyleStats {
  const stats = { ...STYLES[o.baseStyle].stats };
  for (const [k, v] of Object.entries(o.statBonus ?? {}) as [keyof StyleStats, number][]) stats[k] = Math.min(100, stats[k] + v);
  return stats;
}

/** Setzt einen Gegner wie den eigenen Kämpfer zu normalen Stildaten zusammen, mit seiner Stärke in dieser Woche. */
export function opponentStyle(o: OpponentDef, week: number): StyleDef {
  const p = createProfile(o.nickname, o.baseStyle, { ...o.appearance }, o.id);
  const known = new Set(techniquesOf(o.baseStyle, 5).map((t) => t.id));
  for (const id of Object.values(o.loadout)) if (id && techniqueById(id)) known.add(id);
  for (const sub of o.subs) {
    const t = TECHNIQUES.find((x) => x.sub === sub);
    if (t) known.add(t.id);
  }
  p.known = [...known];
  p.loadout = { ...o.loadout };
  fillLoadout(p, techniquesOf(o.baseStyle, 5));
  p.subs = [...o.subs];
  p.stats = opponentFullStats(o);
  return scaleStyle({ ...buildStyle(p), ai: { ...o.ai } }, opponentStrength(o, week));
}

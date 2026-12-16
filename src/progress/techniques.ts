import { STYLES, STYLE_ORDER } from '../sim/styles';
import type { GymStyleId, MoveSet, StyleId, SubFamily } from '../sim/types';
import type { SlotId, TechniqueDef } from './types';

export const MOVE_SLOTS = ['j', 'k', 'l', 'downK', 'downL', 'clinchJ', 'clinchK', 'clinchL'] as const;
/** Plätze, die immer belegt sein müssen; ihre Techniken gibt es in jedem Gym ab Rang 1. */
export const REQUIRED_SLOTS: SlotId[] = ['j', 'k', 'clinchJ', 'clinchK', 'clinchL', 'shoot', 'clinchTakedown'];

export const SUB_NAMES: Record<SubFamily, string> = {
  armbar: 'Armbar', triangle: 'Triangle', kimura: 'Kimura', rnc: 'Rear Naked Choke',
};

type RankTable = Partial<Record<SlotId, number>> & { subs?: Partial<Record<SubFamily, number>> };

/** Ab welchem Rang ein Gym eine Technik lehrt (Pflichtplätze immer Rang 1). */
const RANKS: Record<GymStyleId, RankTable> = {
  boxing: { l: 2, downK: 2, downL: 3 },
  kickboxing: { downL: 1, l: 2, downK: 3 },
  muaythai: { l: 1, downK: 2, downL: 2 },
  wrestling: { subs: { kimura: 3 } },
  judo: { l: 2, subs: { armbar: 2, kimura: 3, rnc: 4 } },
  bjj: { pullGuard: 1, l: 2, subs: { kimura: 1, armbar: 2, triangle: 3, rnc: 4 } },
  karate: { l: 1, downL: 2 },
};

function buildCatalogue(): TechniqueDef[] {
  const out: TechniqueDef[] = [];
  for (const style of STYLE_ORDER) {
    const s = STYLES[style];
    const table = RANKS[style];
    const rankOf = (slot: SlotId) => (REQUIRED_SLOTS.includes(slot) ? 1 : table[slot] ?? 2);
    for (const slot of MOVE_SLOTS) {
      const move = s.moves[slot as keyof MoveSet];
      if (move) out.push({ id: `${style}.${slot}`, style, slot, rank: rankOf(slot), name: move.name, move });
    }
    out.push({ id: `${style}.shoot`, style, slot: 'shoot', rank: 1, name: s.grappling.shoot.name, takedown: s.grappling.shoot });
    out.push({ id: `${style}.clinchTakedown`, style, slot: 'clinchTakedown', rank: 1, name: s.grappling.clinchTakedown.name,
      takedown: s.grappling.clinchTakedown });
    if (s.grappling.canPullGuard) out.push({ id: `${style}.pullGuard`, style, slot: 'pullGuard', rank: rankOf('pullGuard'), name: 'Guard ziehen' });
    for (const sub of s.submissions) {
      out.push({ id: `${style}.sub.${sub}`, style, slot: 'sub', rank: table.subs?.[sub] ?? 3, name: SUB_NAMES[sub], sub });
    }
  }
  return out;
}

export const TECHNIQUES: TechniqueDef[] = buildCatalogue();
const BY_ID = new Map(TECHNIQUES.map((t) => [t.id, t]));

export function techniqueById(id: string | null | undefined): TechniqueDef | undefined {
  return id ? BY_ID.get(id) : undefined;
}

/** Alle Techniken eines Gyms bis einschließlich Rang maxRank. */
export function techniquesOf(style: StyleId, maxRank: number): TechniqueDef[] {
  return TECHNIQUES.filter((t) => t.style === style && t.rank <= maxRank);
}

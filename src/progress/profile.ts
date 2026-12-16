import { createCareer, hashSeed } from '../career/state';
import { STYLES } from '../sim/styles';
import type { GymStyleId, MoveDef, MoveSet, StyleDef, StyleId, StyleStats, SubFamily } from '../sim/types';
import { MOVE_SLOTS, techniqueById, techniquesOf } from './techniques';
import type { Appearance, FighterProfile, SlotId, TechniqueDef } from './types';

export const START_FACTOR = 0.45;
export const START_MIN = 15;

/** Legt die gelernten Techniken auf ihre Plätze (erste passende gewinnt, vorhandene Belegung bleibt). */
export function fillLoadout(p: FighterProfile, techs: TechniqueDef[]): void {
  for (const t of techs) {
    if (t.slot === 'sub') {
      if (t.sub && !p.subs.includes(t.sub)) p.subs.push(t.sub);
    } else if (!p.loadout[t.slot]) p.loadout[t.slot] = t.id;
  }
}

export function createProfile(name: string, baseStyle: GymStyleId, appearance: Appearance, id: string): FighterProfile {
  const base = STYLES[baseStyle].stats;
  const stats = { ...base };
  for (const k of Object.keys(stats) as (keyof StyleStats)[]) stats[k] = Math.max(START_MIN, Math.round(base[k] * START_FACTOR));
  const techs = techniquesOf(baseStyle, 1);
  const p: FighterProfile = {
    version: 2, id, name, baseStyle, appearance, stats,
    ranks: { [baseStyle]: { rank: 1, xp: 0 } },
    known: techs.map((t) => t.id), loadout: {}, subs: [], career: createCareer(hashSeed(id)),
    fitness: { muscle: 0, lastLiftDay: 0 },
  };
  fillLoadout(p, techs);
  return p;
}

/** Technik auf einem Platz, wenn sie gelernt ist und dorthin passt. */
export function slotTechnique(p: FighterProfile, slot: SlotId): TechniqueDef | undefined {
  const t = techniqueById(p.loadout[slot]);
  return t && t.slot === slot && p.known.includes(t.id) ? t : undefined;
}

/** Submissions, die gelernt und eingeschaltet sind. */
export function knownSubs(p: FighterProfile): SubFamily[] {
  const learned = new Set(p.known.map((id) => techniqueById(id)?.sub).filter((s): s is SubFamily => !!s));
  return p.subs.filter((s) => learned.has(s));
}

/** Setzt das Profil zu ganz normalen Stildaten für Kampf und Übungen zusammen. */
export function buildStyle(p: FighterProfile): StyleDef {
  const base = STYLES[p.baseStyle];
  const moves = { ...base.moves } as MoveSet;
  for (const slot of MOVE_SLOTS) {
    const t = slotTechnique(p, slot);
    const fallback = slot === 'l' || slot === 'downK' || slot === 'downL' ? null : base.moves[slot];
    (moves as unknown as Record<string, MoveDef | null>)[slot] = t?.move ?? fallback;
  }
  const a = p.appearance;
  return {
    ...base,
    name: p.name,
    description: '',
    stats: { ...p.stats },
    moves,
    grappling: {
      shoot: slotTechnique(p, 'shoot')?.takedown ?? base.grappling.shoot,
      clinchTakedown: slotTechnique(p, 'clinchTakedown')?.takedown ?? base.grappling.clinchTakedown,
      canPullGuard: !!slotTechnique(p, 'pullGuard'),
    },
    submissions: knownSubs(p),
    muscle: p.fitness.muscle,
    outfit: {
      top: a.top, topColor: a.topColor, accent: a.accent, bottom: a.bottom, bottomColor: a.bottomColor,
      skin: a.skin, hair: a.hair, belt: a.belt, armbands: a.armbands, muscle: p.fitness.muscle,
      ...(a.body === 'f' ? { body: 'f' as const } : {}),
    },
  };
}

/** Standard-Aussehen im Outfit des Stils. */
export function defaultAppearance(style: StyleId): Appearance {
  const o = STYLES[style].outfit;
  return {
    skin: o.skin, hair: o.hair, top: o.top, bottom: o.bottom, topColor: o.topColor, bottomColor: o.bottomColor,
    accent: o.accent, belt: o.belt, armbands: o.armbands, body: 'm',
  };
}

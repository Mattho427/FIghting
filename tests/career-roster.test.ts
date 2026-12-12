import { expect, test } from 'vitest';
import { opponentReaction, opponentStrength, opponentStyle, styleRating } from '../src/career/opponent';
import { RIVAL_ID, ROSTER, opponentById, type LineKind } from '../src/career/roster';
import { createProfile, defaultAppearance } from '../src/progress/profile';
import { techniqueById } from '../src/progress/techniques';
import { FIGHTER_ACCESSORIES } from '../src/render/accessories';
import { STYLES } from '../src/sim/styles';

const KINDS: LineKind[] = ['pre', 'win', 'loss', 'rematch', 'respect', 'dismiss'];
const champ = ROSTER.find((o) => o.startPlace === 1)!;
const rival = opponentById(RIVAL_ID)!;

test('zwölf gegner mit eindeutigen plätzen 1–12, genau ein rivale auf 12', () => {
  expect(ROSTER).toHaveLength(12);
  expect(ROSTER.map((o) => o.startPlace)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  expect(new Set(ROSTER.map((o) => o.id)).size).toBe(12);
  expect(ROSTER.filter((o) => o.rival)).toHaveLength(1);
  expect(rival.startPlace).toBe(12);
  expect(champ.nickname).toBe('Der Eiserne');
});

test('jeder grundstil höchstens zweimal, keine zwei gegner mit gleichem stil und gleichem ki-profil', () => {
  const count = new Map<string, number>();
  for (const o of ROSTER) count.set(o.baseStyle, (count.get(o.baseStyle) ?? 0) + 1);
  for (const n of count.values()) expect(n).toBeLessThanOrEqual(2);
  expect(count.size).toBe(7);
  const keys = ROSTER.map((o) => `${o.baseStyle}:${JSON.stringify(o.ai)}`);
  expect(new Set(keys).size).toBe(12);
  for (const o of ROSTER) expect(JSON.stringify(o.ai)).not.toBe(JSON.stringify(STYLES[o.baseStyle].ai));
});

test('sprüche: jede art 2–4 zeilen, keine zeile doppelt in der ganzen liste', () => {
  const all: string[] = [];
  for (const o of ROSTER) {
    for (const k of KINDS) {
      expect(o.lines[k].length, `${o.id}.${k}`).toBeGreaterThanOrEqual(2);
      expect(o.lines[k].length, `${o.id}.${k}`).toBeLessThanOrEqual(4);
      all.push(...o.lines[k]);
    }
  }
  expect(new Set(all).size).toBe(all.length);
});

test('zubehör nur aus FIGHTER_ACCESSORIES, belegung nur mit bekannten technik-ids, look unterscheidet sich paarweise', () => {
  for (const o of ROSTER) {
    for (const a of o.accessories) expect(FIGHTER_ACCESSORIES).toContain(a);
    for (const [slot, id] of Object.entries(o.loadout)) {
      const t = techniqueById(id);
      expect(t, `${o.id} ${id}`).toBeDefined();
      expect(t!.slot).toBe(slot);
    }
    for (const sub of o.subs) expect(['armbar', 'triangle', 'kimura', 'rnc']).toContain(sub);
  }
  const looks = ROSTER.map((o) => JSON.stringify([o.appearance, [...o.accessories].sort()]));
  expect(new Set(looks).size).toBe(12);
});

test('stärke: platz 12 → 0.55, platz 1 → 1.0, +0.005/woche, rivale +0.015/woche, höchstens 1', () => {
  expect(opponentStrength(rival, 0)).toBeCloseTo(0.55, 5);
  expect(opponentStrength(champ, 0)).toBeCloseTo(1, 5);
  expect(opponentStrength(rival, 10)).toBeCloseTo(0.7, 5);
  const eleven = ROSTER.find((o) => o.startPlace === 11)!;
  expect(opponentStrength(eleven, 0)).toBeCloseTo(0.55 + 0.45 / 11, 5);
  expect(opponentStrength(eleven, 4)).toBeCloseTo(0.55 + 0.45 / 11 + 0.02, 5);
  expect(opponentStrength(champ, 5)).toBe(1);
  expect(opponentStrength(rival, 100)).toBe(1);
});

test('reaktion 20 unten, 10 oben', () => {
  expect(opponentReaction(0.55)).toBe(20);
  expect(opponentReaction(1)).toBe(10);
  expect(opponentReaction(0.775)).toBe(15);
});

test('opponentStyle nutzt den mix', () => {
  const d = opponentStyle(champ, 0);
  expect(d.moves.j?.name).toBe(STYLES.boxing.moves.j?.name);
  expect(d.submissions).toContain('rnc');
  expect(d.ai).toEqual(champ.ai);
  expect(d.name).toBe(champ.nickname);
  const kenji = ROSTER.find((o) => o.startPlace === 3)!;
  expect(opponentStyle(kenji, 0).grappling.clinchTakedown.name).toBe(STYLES.judo.grappling.clinchTakedown.name);
  expect(styleRating(opponentStyle(champ, 0).stats)).toBeGreaterThan(styleRating(opponentStyle(rival, 0).stats) + 15);
});

test('frischer kämpfer ist schwächer als platz 12', () => {
  const p = createProfile('Neu', 'boxing', defaultAppearance('boxing'), 'n');
  expect(styleRating(p.stats)).toBeLessThan(styleRating(opponentStyle(rival, 0)));
});

test('gegner nutzen alle techniken ihres grundstils (boxer hat den haken)', () => {
  const doyle = opponentById('doyle')!;
  expect(opponentStyle(doyle, 0).moves.l?.name).toBe(STYLES.boxing.moves.l?.name);
  expect(opponentStyle(doyle, 0).moves.downL?.name).toBe(STYLES.boxing.moves.downL?.name);
  expect(opponentStyle(opponentById('arata')!, 0).submissions).toEqual([]);
});

test('jeder gegner hat zwei bis drei eigene sprüche für unterwegs', () => {
  const all = ROSTER.flatMap((o) => o.lines.street);
  for (const o of ROSTER) expect(o.lines.street.length, o.id).toBeGreaterThanOrEqual(2);
  for (const o of ROSTER) expect(o.lines.street.length, o.id).toBeLessThanOrEqual(3);
  expect(new Set(all).size).toBe(all.length);
  for (const l of all) expect(l.toLowerCase()).not.toContain('ehre');
});

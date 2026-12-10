import { STYLES, STYLE_ORDER, getStyle } from '../src/sim/styles';
import { createFighter } from '../src/sim/fighter';
import type { MoveDef } from '../src/sim/types';

const STAT_KEYS = ['power', 'speed', 'footwork', 'headMovement', 'clinch', 'takedown', 'tdDefense', 'throws',
  'groundOffense', 'groundDefense', 'submissions', 'cardio'] as const;

function checkMove(m: MoveDef) {
  expect(m.startup).toBeGreaterThan(0);
  expect(m.active).toBeGreaterThan(0);
  expect(m.recovery).toBeGreaterThan(0);
  expect(m.reach).toBeGreaterThan(0);
  expect(m.damage).toBeGreaterThan(0);
  expect(m.name.length).toBeGreaterThan(0);
}

describe('stil-daten', () => {
  test('mindestens boxen und bjj sind vorhanden', () => {
    expect(STYLE_ORDER).toContain('boxing');
    expect(STYLE_ORDER).toContain('bjj');
  });

  for (const id of STYLE_ORDER) {
    test(`${id}: stats in 0..100, pflicht-moves gültig, outfit vollständig`, () => {
      const s = getStyle(id);
      expect(s.id).toBe(id);
      for (const k of STAT_KEYS) {
        expect(s.stats[k]).toBeGreaterThanOrEqual(0);
        expect(s.stats[k]).toBeLessThanOrEqual(100);
      }
      for (const m of [s.moves.j, s.moves.k, s.moves.clinchJ, s.moves.clinchK, s.moves.clinchL]) checkMove(m);
      for (const m of [s.moves.l, s.moves.downK, s.moves.downL]) if (m) checkMove(m);
      expect(s.grappling.shoot.startup).toBeGreaterThan(0);
      expect(s.grappling.clinchTakedown.startup).toBeGreaterThan(0);
      for (const c of [s.outfit.topColor, s.outfit.bottomColor, s.outfit.accent, s.outfit.skin, s.outfit.hair]) expect(c).toMatch(/^#/);
      expect(s.altColors.topColor).not.toBe(s.outfit.topColor);
    });
  }

  test('boxen schlägt stärker und schneller, bjj ist am boden stärker', () => {
    const b = STYLES.boxing.stats;
    const j = STYLES.bjj.stats;
    expect(b.power).toBeGreaterThan(j.power);
    expect(b.speed).toBeGreaterThan(j.speed);
    expect(j.submissions).toBeGreaterThan(b.submissions);
    expect(j.groundDefense).toBeGreaterThan(b.groundDefense);
  });

  test('boxen hat keine kicks', () => {
    expect(Object.values(STYLES.boxing.moves).every((m) => !m || m.kind !== 'kick')).toBe(true);
  });
});

describe('kämpfer', () => {
  test('createFighter startet voll und mit stilfarben', () => {
    const f = createFighter(STYLES.bjj, 1, 800, false);
    expect(f.health).toBe(100);
    expect(f.stamina).toBe(100);
    expect(f.daze).toBe(0);
    expect(f.facing).toBe(-1);
    expect(f.colors.topColor).toBe(STYLES.bjj.outfit.topColor);
    const alt = createFighter(STYLES.bjj, 1, 800, true);
    expect(alt.colors.topColor).toBe(STYLES.bjj.altColors.topColor);
  });
});

import { STYLES } from '../src/sim/styles';
import { createMatchFromDefs } from '../src/sim/match';
import { availableSub } from '../src/sim/ground';
import { buildStyle, createProfile } from '../src/progress/profile';
import { applySession, canQuickTrain, rankName, statCap, visitGym } from '../src/progress/training';
import type { Appearance } from '../src/progress/types';
import type { StyleStats } from '../src/sim/types';

const look: Appearance = { skin: '#c68e63', hair: '#1a120c', top: 'rashguard', bottom: 'shorts', topColor: '#123456', bottomColor: '#222222', accent: '#ffcc00' };
const boxer = () => createProfile('Max', 'boxing', { ...look }, 'p1');

describe('training', () => {
  test('erster besuch gibt rang 1 und die rang-1-techniken', () => {
    const p = boxer();
    const learned = visitGym(p, 'bjj').map((t) => t.id);
    expect(p.ranks.bjj).toEqual({ rank: 1, xp: 0 });
    expect(learned).toEqual(expect.arrayContaining(['bjj.pullGuard', 'bjj.sub.kimura', 'bjj.shoot']));
    expect(p.known).toContain('bjj.sub.kimura');
    expect(p.loadout.pullGuard).toBe('bjj.pullGuard');
    expect(p.loadout.shoot).toBe('boxing.shoot');
    expect(visitGym(p, 'bjj')).toEqual([]);
  });

  test('perfekte übung: 50 ep, werte steigen, nie über die decke', () => {
    const p = boxer();
    const r = applySession(p, 'boxing', 'drill', 1);
    expect(r.xp).toBe(50);
    expect(p.ranks.boxing!.xp).toBe(50);
    expect(r.gains.power).toBeCloseTo(0.6, 5);
    expect(p.stats.power).toBeCloseTo(38.6, 5);
    expect(r.gains.submissions).toBeUndefined();
    for (const k of Object.keys(p.stats) as (keyof StyleStats)[]) expect(p.stats[k]).toBeLessThanOrEqual(statCap(p, k));
  });

  test('rang 2 bei 120 ep, mit neuen techniken', () => {
    const p = boxer();
    applySession(p, 'boxing', 'drill', 1);
    applySession(p, 'boxing', 'drill', 1);
    const r = applySession(p, 'boxing', 'drill', 1);
    expect(r.rankUp).toBe(2);
    expect(p.ranks.boxing!.rank).toBe(2);
    expect(r.learned.map((t) => t.id)).toContain('boxing.l');
    expect(p.loadout.l).toBe('boxing.l');
    expect(rankName('boxing', 2)).toBe('Amateur');
    expect(rankName('bjj', 2)).toBe('Blaugurt');
  });

  test('decke wächst mit dem rang: schwarzgurt bjj = bjj-meisterwerte', () => {
    const p = boxer();
    visitGym(p, 'bjj');
    p.ranks.bjj = { rank: 3, xp: 300 };
    expect(statCap(p, 'submissions')).toBe(68);
    p.ranks.bjj = { rank: 5, xp: 1000 };
    expect(statCap(p, 'submissions')).toBe(STYLES.bjj.stats.submissions);
  });

  test('schnelltraining zählt nur einmal zwischen zwei echten einheiten', () => {
    const p = boxer();
    expect(canQuickTrain(p, 'boxing')).toBe(true);
    const r = applySession(p, 'boxing', 'quick', 1, 'power');
    expect(r.xp).toBe(20);
    expect(Object.keys(r.gains)).toEqual(['power']);
    expect(canQuickTrain(p, 'boxing')).toBe(false);
    for (let i = 0; i < 49; i++) expect(applySession(p, 'boxing', 'quick', 1, 'power').xp).toBe(0);
    expect(p.ranks.boxing!.xp).toBe(20);
    applySession(p, 'boxing', 'drill', 0.5);
    expect(canQuickTrain(p, 'boxing')).toBe(true);
  });

  test('werte bleiben unter decke und 100, auch nach 200 perfekten übungen', () => {
    const p = boxer();
    for (let i = 0; i < 200; i++) applySession(p, i % 2 ? 'muaythai' : 'boxing', 'drill', 1);
    expect(p.ranks.boxing!.rank).toBe(5);
    for (const k of Object.keys(p.stats) as (keyof StyleStats)[]) {
      expect(p.stats[k]).toBeLessThanOrEqual(Math.min(100, statCap(p, k)));
    }
    expect(p.stats.headMovement).toBeLessThanOrEqual(STYLES.boxing.stats.headMovement);
  });

  test('qualität 0 bringt ep, aber keinen wertezuwachs; nie negativ', () => {
    const p = boxer();
    const before = { ...p.stats };
    const r = applySession(p, 'boxing', 'drill', 0);
    expect(r.xp).toBe(10);
    expect(p.stats).toEqual(before);
    expect(Object.values(r.gains).every((g) => g! >= 0)).toBe(true);
  });

  test('cross-training: boxer im no-gi lab lernt kimura und kann sie im kampf', () => {
    const p = boxer();
    visitGym(p, 'bjj');
    const m = createMatchFromDefs(buildStyle(p), STYLES.bjj, 1);
    expect(availableSub(m.fighters[0], 'sideControl', true, false)).toBe('kimura');
  });
});

test('applySession mit factor 0.5 halbiert zuwachs und ep', () => {
  const app = { skin: '#c68e63', hair: '#111', top: 'tee', bottom: 'shorts', topColor: '#333', bottomColor: '#333', accent: '#c00' } as Appearance;
  const a = createProfile('A', 'boxing', app, 'a');
  const b = createProfile('B', 'boxing', app, 'b');
  const full = applySession(a, 'boxing', 'drill', 1);
  const half = applySession(b, 'boxing', 'drill', 1, undefined, 0.5);
  expect(half.xp).toBe(Math.round(full.xp * 0.5));
  for (const [k, g] of Object.entries(full.gains)) expect(half.gains[k as keyof StyleStats]).toBeCloseTo(g! * 0.5, 1);
});

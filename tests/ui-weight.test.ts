import { expect, test } from 'vitest';
import { createCareer } from '../src/career/state';
import { acceptOffer, beginDay } from '../src/career/week';
import { SAUNA_ENERGY, SAUNA_WATER, offerLimit } from '../src/career/weight';
import { createProfile, defaultAppearance } from '../src/progress/profile';
import { createContext } from '../src/ui/context';
import { FitnessScreen } from '../src/ui/fitness';
import { HomeScreen } from '../src/ui/home';
import { MorningScreen } from '../src/ui/morning';
import { RankingScreen } from '../src/ui/ranking';
import type { Screen } from '../src/ui/screens';
import { fakeCtx } from './fakecanvas';
import { FakeKeys, Marker, MemoryStore, key, step } from './uikeys';

function setup() {
  const p = createProfile('Kim', 'boxing', defaultAppearance('boxing'), 'k1');
  p.career = createCareer(1);
  const store = new MemoryStore([p, null, null]);
  const ctx = createContext(store, [p, null, null]);
  ctx.active = 0;
  return { p, store, ctx, k: new FakeKeys(), back: () => new Marker('hub') };
}

const textsOf = (s: Screen): string => {
  const f = fakeCtx();
  s.draw(f.ctx);
  return f.texts.join(' | ');
};

test('zuhause schaltet knapp essen um, ↓ bleibt der spind', () => {
  const { p, ctx, k, back } = setup();
  let s: Screen = step(new HomeScreen(ctx, back), k);
  expect(textsOf(s)).toMatch(/Essen: normal/);
  expect(textsOf(s)).toMatch(/Gewicht 75,0 kg/);
  s = key(s, k, 'ArrowDown');
  s = key(s, k, 'ArrowDown');
  s = key(s, k, 'Enter');
  expect(p.career.diet).toBe(true);
  expect(s.name).toBe('home');
  expect(textsOf(s)).toMatch(/Essen: knapp/);
  s = key(s, k, 'Enter');
  expect(p.career.diet).toBe(false);
  // ↓ vom Schlafen ist weiter der Spind
  let t: Screen = step(new HomeScreen(ctx, back), k);
  t = key(t, k, 'ArrowDown');
  t = key(t, k, 'Enter');
  expect(t.name).toBe('locker');
});

test('zuhause zeigt limit und was noch fehlt', () => {
  const { p, ctx, k, back } = setup();
  beginDay(p);
  acceptOffer(p, 0);
  const s = step(new HomeScreen(ctx, back), k);
  const lim = p.career.booked!.limit.toFixed(1).replace('.', ',');
  expect(textsOf(s)).toContain(`Limit ${lim} kg`);
});

test('sauna im studio kostet energie und schwitzt', () => {
  const { p, store, ctx, k, back } = setup();
  let s: Screen = step(new FitnessScreen(ctx, back), k);
  expect(textsOf(s)).toMatch(/Sauna/);
  s = key(s, k, 'ArrowDown');
  s = key(s, k, 'ArrowDown');
  s = key(s, k, 'Enter');
  expect(p.career.water).toBeCloseTo(SAUNA_WATER);
  expect(p.career.energy).toBe(100 - SAUNA_ENERGY);
  expect(store.saves.length).toBeGreaterThanOrEqual(1);
  expect(textsOf(s)).toMatch(/73,5 kg/);
  // ↓ ein weiteres Mal: zurück
  s = key(s, k, 'ArrowDown');
  s = key(s, k, 'Enter');
  expect(s.name).toBe('hub');
});

test('angebot zeigt limit und was fehlt', () => {
  const { p, ctx, k, back } = setup();
  beginDay(p);
  const o = p.career.offers[0];
  const lim = o.limit.toFixed(1).replace('.', ',');
  const r = step(new RankingScreen(ctx, back), k);
  expect(textsOf(r)).toContain(`Limit ${lim} kg`);
  const m = step(new MorningScreen(ctx, back), k);
  expect(textsOf(m)).toContain(`Limit ${lim} kg`);
});

test('freitag mit kampf: wiegen in der rangliste, szene erst du, dann der gegner, danach nicht mehr', () => {
  const { p, store, ctx, k, back } = setup();
  beginDay(p);
  acceptOffer(p, 0);
  // Dienstag: noch kein Wiegen
  p.career.day = 1;
  expect((step(new RankingScreen(ctx, back), k) as RankingScreen).actions).not.toContain('weigh');
  p.career.day = 4;
  p.career.weight = p.career.booked!.limit;
  let s: Screen = step(new RankingScreen(ctx, back), k);
  expect((s as RankingScreen).actions[0]).toBe('weigh');
  s = key(s, k, 'Enter');
  expect(s.name).toBe('weighin');
  expect(p.career.booked!.weighIn?.verdict).toBe('made');
  expect(store.saves.at(-1)![1]!.career.booked!.weighIn).toBeDefined();
  expect((s as unknown as { phase: string }).phase).toBe('me');
  expect(textsOf(s)).not.toMatch(/GEMACHT/); // erst wenn die Nadel steht
  s = step(s, k, 30);
  expect(textsOf(s)).toMatch(/GEMACHT/);
  s = key(s, k, 'Enter');
  expect((s as unknown as { phase: string }).phase).toBe('opp');
  s = step(s, k, 30);
  s = key(s, k, 'Enter');
  expect(s.name).toBe('ranking');
  expect((s as RankingScreen).actions).not.toContain('weigh');
});

test('zu schwer: gegner sagt ab, die szene endet nach dir', () => {
  const { p, ctx, k, back } = setup();
  beginDay(p);
  acceptOffer(p, 0);
  // fester Gegner, nicht der Rivale (der sagt nie ab)
  p.career.booked = { ...p.career.booked!, opponent: 'herrera', rival: false, limit: offerLimit(p, 'herrera') };
  p.career.day = 4;
  p.career.weight = p.career.booked!.limit + 3;
  let s: Screen = step(new RankingScreen(ctx, back), k);
  s = key(s, k, 'Enter');
  expect(s.name).toBe('weighin');
  s = step(s, k, 30);
  expect(textsOf(s)).toMatch(/ABGESAGT/);
  s = key(s, k, 'Enter');
  expect(s.name).toBe('ranking');
  expect(p.career.booked).toBeNull();
});

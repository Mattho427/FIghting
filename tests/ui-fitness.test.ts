import { expect, test } from 'vitest';
import { sceneFor } from '../src/audio/music';
import { createProfile, defaultAppearance } from '../src/progress/profile';
import { createContext } from '../src/ui/context';
import { FitnessScreen } from '../src/ui/fitness';
import type { Screen } from '../src/ui/screens';
import { fakeCtx } from './fakecanvas';
import { FakeKeys, Marker, MemoryStore, key, step } from './uikeys';

function setup() {
  const p = createProfile('Kim', 'boxing', defaultAppearance('boxing'), 'k1');
  const store = new MemoryStore([p, null, null]);
  const ctx = createContext(store, [p, null, null]);
  ctx.active = 0;
  return { p, store, ctx, k: new FakeKeys(), back: () => new Marker('hub') };
}

/** Spielt das laufende Taktspiel perfekt: drückt genau einen Tick vor dem Takt die verlangte Taste. */
function playPerfect(s: Screen, k: FakeKeys): Screen {
  const f = s as FitnessScreen;
  for (let i = 0; i < 5000 && f.session && !f.session.done; i++) {
    const se = f.session;
    if (se.nextBeat() === se.tick + 1) {
      const want = se.expected();
      k.press(want === 'light' ? 'KeyJ' : want === 'left' ? 'ArrowLeft' : 'ArrowRight');
    }
    s = step(s, k);
  }
  return step(s, k);
}

test('krafttraining perfekt gespielt: kraft und muskeln steigen, 25 energie weg, gespeichert', () => {
  const { p, store, ctx, k, back } = setup();
  const power = p.stats.power;
  const energy = p.career.energy;
  let s: Screen = new FitnessScreen(ctx, back);
  expect((s as FitnessScreen).mode).toBe('menu');
  s = key(s, k, 'Enter');
  expect((s as FitnessScreen).mode).toBe('lift');
  s = playPerfect(s, k);
  expect((s as FitnessScreen).mode).toBe('result');
  expect((s as FitnessScreen).session?.result().stars).toBe(5);
  expect(p.stats.power).toBeGreaterThan(power);
  expect(p.fitness.muscle).toBeCloseTo(6, 5);
  expect(p.career.energy).toBe(energy - 25);
  expect(store.saves).toHaveLength(1);
  expect(store.saves[0][1]?.fitness.muscle).toBeCloseTo(6, 5);
  s = step(s, k, 40);
  s = key(s, k, 'Enter');
  expect((s as FitnessScreen).mode).toBe('menu');
});

test('kardio perfekt gespielt: kondition steigt', () => {
  const { p, store, ctx, k, back } = setup();
  const cardio = p.stats.cardio;
  let s: Screen = new FitnessScreen(ctx, back);
  s = key(s, k, 'ArrowDown');
  s = key(s, k, 'Enter');
  expect((s as FitnessScreen).mode).toBe('run');
  s = playPerfect(s, k);
  expect((s as FitnessScreen).mode).toBe('result');
  expect(p.stats.cardio).toBeGreaterThan(cardio);
  expect(p.fitness.muscle).toBe(0);
  expect(store.saves).toHaveLength(1);
});

test('esc im spiel: kein ertrag, keine energie, nicht gespeichert', () => {
  const { p, store, ctx, k, back } = setup();
  const before = structuredClone(p);
  let s: Screen = new FitnessScreen(ctx, back);
  s = key(s, k, 'Enter');
  s = step(s, k, 100);
  k.press('KeyJ');
  s = step(s, k, 20);
  s = key(s, k, 'Escape');
  expect(s.name).toBe('fitness');
  expect((s as FitnessScreen).mode).toBe('menu');
  expect(p.stats).toEqual(before.stats);
  expect(p.fitness).toEqual(before.fitness);
  expect(p.career.energy).toBe(before.career.energy);
  expect(store.saves).toHaveLength(0);
});

test('menü zeigt kraft, kondition und muskeln', () => {
  const { ctx, back } = setup();
  const s = new FitnessScreen(ctx, back);
  const f = fakeCtx();
  s.draw(f.ctx);
  const all = f.texts.join(' | ');
  expect(all).toContain('Kraft');
  expect(all).toContain('Kondition');
  expect(all).toContain('Muskeln');
  expect(all).toContain('Krafttraining');
  expect(all).toContain('Kardio');
});

test('esc im menü geht zurück', () => {
  const { ctx, k, back } = setup();
  const s = key(new FitnessScreen(ctx, back), k, 'Escape');
  expect(s.name).toBe('hub');
});

test('im studio läuft die gym-musik', () => {
  expect(sceneFor('fitness')).toBe('gym');
});

test('im taktspiel sind die tasten still (kein menü-klick), im menü nicht', () => {
  const { ctx, k, back } = setup();
  let s: Screen = new FitnessScreen(ctx, back);
  expect(s.quietKeys).toBeFalsy();
  s = key(s, k, 'ArrowDown');
  s = key(s, k, 'Enter');
  expect((s as FitnessScreen).mode).toBe('run');
  expect(s.quietKeys).toBe(true);
});

test('beschriftung: krafttraining bringt schlagkraft und muskeln', () => {
  const { ctx, back } = setup();
  const f = fakeCtx();
  new FitnessScreen(ctx, back).draw(f.ctx);
  expect(f.texts.join(' | ')).toContain('Schlagkraft + Muskeln');
});

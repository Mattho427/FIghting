import { expect, test } from 'vitest';
import { createProfile, defaultAppearance } from '../src/progress/profile';
import type { FighterProfile } from '../src/progress/types';
import { STYLE_ORDER } from '../src/sim/styles';
import { createContext } from '../src/ui/context';
import type { DrillScreen } from '../src/ui/drill';
import { GymScreen } from '../src/ui/gym';
import { HubScreen } from '../src/ui/hub';
import { perfectBot, runDrill } from './drillbot';
import { fakeCtx } from './fakecanvas';
import { FakeKeys, Marker, MemoryStore, key, step } from './uikeys';

function setup(base: FighterProfile['baseStyle'] = 'boxing') {
  const p = createProfile('Kim', base, defaultAppearance(base), 'k1');
  const store = new MemoryStore([p, null, null]);
  const ctx = createContext(store, [p, null, null]);
  ctx.active = 0;
  return { p, store, ctx, k: new FakeKeys(), back: () => new Marker('title') };
}

test('erster gym-besuch gibt rang 1 und speichert', () => {
  const { p, store, ctx, k, back } = setup('boxing');
  let s = step(new HubScreen(ctx, back), k);
  expect(s.name).toBe('hub');
  for (let i = 0; i < STYLE_ORDER.indexOf('judo'); i++) s = key(s, k, 'ArrowRight');
  s = key(s, k, 'Enter');
  expect(s.name).toBe('gym');
  expect(p.ranks.judo?.rank).toBe(1);
  expect(p.known.some((t) => t.startsWith('judo.'))).toBe(true);
  expect(store.saves).toHaveLength(1);
  expect(store.saves[0][1]?.ranks.judo?.rank).toBe(1);
  // das eigene Gym kennt man schon: kein weiteres Speichern
  s = key(s, k, 'Escape');
  expect(s.name).toBe('hub');
  s = key(s, k, 'Enter');
  expect(s.name).toBe('gym');
  expect(store.saves).toHaveLength(1);
});

test('übung bis zum ende → ergebnis → ep im profil und gespeichert', () => {
  const { p, store, ctx, k, back } = setup('boxing');
  let s = key(new GymScreen(ctx, 'boxing', back), k, 'Enter');
  expect(s.name).toBe('drill');
  const d = s as DrillScreen;
  expect(d.drill.id).toBe('pads');
  runDrill(d.drill, perfectBot(), 20000);
  expect(d.drill.done).toBe(true);
  expect(store.saves).toHaveLength(0);
  s = step(s, k);
  expect(d.phase).toBe('result');
  expect(d.session?.xp).toBeGreaterThan(0);
  expect(p.ranks.boxing?.xp).toBe(d.session?.xp);
  expect(store.saves).toHaveLength(1);
  expect(store.saves[0][1]?.ranks.boxing?.xp).toBe(d.session?.xp);
  s = step(s, k, 40);
  s = key(s, k, 'Enter');
  expect(s.name).toBe('gym');
});

test('schnelltraining mit schwerpunkt erhöht nur diesen wert und cardio nicht', () => {
  const { p, store, ctx, k, back } = setup('boxing');
  const before = { ...p.stats };
  let s: ReturnType<typeof step> = new GymScreen(ctx, 'boxing', back);
  for (let i = 0; i < 3; i++) s = key(s, k, 'ArrowDown');
  s = key(s, k, 'Enter');
  expect((s as GymScreen).mode).toBe('quick');
  s = key(s, k, 'Enter');
  expect((s as GymScreen).mode).toBe('quickResult');
  expect(p.stats.power).toBeGreaterThan(before.power);
  for (const kk of Object.keys(before) as (keyof typeof before)[]) if (kk !== 'power') expect(p.stats[kk], kk).toBe(before[kk]);
  expect(store.saves).toHaveLength(1);
  // gleich noch einmal geht nicht: der Eintrag ist gesperrt
  s = key(s, k, 'Enter');
  expect((s as GymScreen).mode).toBe('menu');
  const power = p.stats.power;
  s = key(s, k, 'Enter');
  expect((s as GymScreen).mode).toBe('menu');
  expect(p.stats.power).toBe(power);
  expect(store.saves).toHaveLength(1);
});

test('esc in der übung bricht ohne fortschritt ab', () => {
  const { p, store, ctx, k, back } = setup('karate');
  const snap = structuredClone(p);
  let s = key(new GymScreen(ctx, 'karate', back), k, 'Enter');
  expect(s.name).toBe('drill');
  k.press('KeyJ');
  s = step(s, k, 200);
  s = key(s, k, 'Escape');
  expect(s.name).toBe('gym');
  expect(p).toEqual(snap);
  expect(store.saves).toHaveLength(0);
});

test('schnelltraining kostet 15 energie', () => {
  const p = createProfile('Kim', 'boxing', defaultAppearance('boxing'), 'k1');
  const ctx = createContext(new MemoryStore([p, null, null]), [p, null, null]);
  ctx.active = 0;
  const k = new FakeKeys();
  let s: ReturnType<typeof step> = new GymScreen(ctx, 'boxing', () => new Marker('hub'));
  s = key(s, k, 'ArrowDown');
  s = key(s, k, 'ArrowDown');
  s = key(s, k, 'ArrowDown');
  s = key(s, k, 'Enter');
  expect((s as GymScreen).mode).toBe('quick');
  s = key(s, k, 'Enter');
  expect((s as GymScreen).mode).toBe('quickResult');
  expect(p.career.energy).toBe(85);
});

test('schnelltraining müde: hinweis auf halben ertrag', () => {
  const p = createProfile('Kim', 'boxing', defaultAppearance('boxing'), 'k1');
  p.career.energy = 10;
  const ctx = createContext(new MemoryStore([p, null, null]), [p, null, null]);
  ctx.active = 0;
  const k = new FakeKeys();
  let s: ReturnType<typeof step> = new GymScreen(ctx, 'boxing', () => new Marker('hub'));
  for (let i = 0; i < 3; i++) s = key(s, k, 'ArrowDown');
  s = key(s, k, 'Enter');
  s = key(s, k, 'Enter');
  const fc = fakeCtx();
  s.draw(fc.ctx);
  expect(fc.texts.join(' ')).toMatch(/halber Ertrag/);
});

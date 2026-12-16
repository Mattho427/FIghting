import { expect, test } from 'vitest';
import { createProfile, defaultAppearance } from '../src/progress/profile';
import { createContext } from '../src/ui/context';
import type { CreateScreen } from '../src/ui/create';
import type { SlotScreen } from '../src/ui/slots';
import { TitleScreen } from '../src/ui/title';
import { FakeKeys, Marker, MemoryStore, key, step } from './uikeys';

const hub = () => new Marker('hub');

test('anlegen: name tippen, stil wählen, bestätigen → profil im platz und gespeichert', () => {
  const store = new MemoryStore();
  const ctx = createContext(store, [null, null, null]);
  const k = new FakeKeys();
  let s = step(new TitleScreen(ctx, hub), k);
  expect(s.name).toBe('title');
  s = key(s, k, 'Enter');
  expect(s.name).toBe('slots');
  s = key(s, k, 'Enter');
  expect(s.name).toBe('create');
  k.type('Mia');
  s = step(s, k);
  expect((s as CreateScreen).draft.name).toBe('Mia');
  s = key(s, k, 'Enter');
  expect((s as CreateScreen).step).toBe('style');
  s = key(s, k, 'ArrowRight');
  for (let i = 0; i < 7 && s.name === 'create'; i++) s = key(s, k, 'Enter');
  expect(s.name).toBe('lesson');
  s = key(s, k, 'Escape');
  expect(s.name).toBe('hub');
  const p = ctx.slots[0]!;
  expect(p.name).toBe('Mia');
  expect(p.baseStyle).toBe('kickboxing');
  expect(p.ranks.kickboxing?.rank).toBe(1);
  expect(ctx.active).toBe(0);
  expect(store.saves).toHaveLength(1);
  expect(store.saves[0][0]).toBe(0);
  expect(store.saves[0][1]?.name).toBe('Mia');
});

test('leerer name wird nicht angenommen', () => {
  const ctx = createContext(new MemoryStore(), [null, null, null]);
  const k = new FakeKeys();
  let s = key(key(new TitleScreen(ctx, hub), k, 'Enter'), k, 'Enter');
  expect(s.name).toBe('create');
  s = key(s, k, 'Enter');
  expect((s as CreateScreen).step).toBe('name');
  k.type('   ');
  s = key(s, k, 'Enter');
  expect((s as CreateScreen).step).toBe('name');
  k.press('Backspace');
  k.press('Backspace');
  k.press('Backspace');
  k.type('Bo');
  s = key(s, k, 'Enter');
  expect((s as CreateScreen).step).toBe('style');
  expect((s as CreateScreen).draft.name).toBe('Bo');
  expect(ctx.slots[0]).toBeNull();
});

test('löschen nur nach bestätigung', () => {
  const p = createProfile('Alt', 'judo', defaultAppearance('judo'), 'p1');
  const store = new MemoryStore([null, p, null]);
  const ctx = createContext(store, [null, p, null]);
  ctx.active = 1;
  const k = new FakeKeys();
  // Die Auswahl startet beim gewählten Kämpfer (Platz 2).
  let s = key(new TitleScreen(ctx, hub), k, 'Enter');
  s = key(s, k, 'Delete');
  expect((s as SlotScreen).confirming).toBe(true);
  expect(ctx.slots[1]).not.toBeNull();
  s = key(s, k, 'KeyN');
  expect((s as SlotScreen).confirming).toBe(false);
  expect(ctx.slots[1]).not.toBeNull();
  expect(store.saves).toHaveLength(0);
  s = key(s, k, 'Delete');
  s = key(s, k, 'KeyJ');
  expect(ctx.slots[1]).toBeNull();
  expect(ctx.active).toBeNull();
  expect(store.saves).toEqual([[1, null]]);
  expect(s.name).toBe('slots');
});

test('vorhandenen kämpfer wählen führt ins viertel, schnellkampf mit esc zurück zum titel', () => {
  const p = createProfile('Rafa', 'bjj', defaultAppearance('bjj'), 'p2');
  const ctx = createContext(new MemoryStore([p, null, null]), [p, null, null]);
  const k = new FakeKeys();
  const s = key(key(new TitleScreen(ctx, hub), k, 'Enter'), k, 'Enter');
  expect(s.name).toBe('hub');
  expect(ctx.active).toBe(0);
  let q = key(new TitleScreen(ctx, hub), k, 'ArrowDown');
  q = key(q, k, 'Enter');
  expect(q.name).toBe('select');
  q = key(q, k, 'Escape');
  expect(q.name).toBe('title');
});

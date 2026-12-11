import { expect, test } from 'vitest';
import { createProfile, defaultAppearance } from '../src/progress/profile';
import type { SaveStore } from '../src/save/store';
import { createContext, loadInto } from '../src/ui/context';
import type { Screen } from '../src/ui/screens';
import { SlotScreen } from '../src/ui/slots';
import { TitleScreen } from '../src/ui/title';
import { fakeCtx } from './fakecanvas';
import { FakeKeys, Marker, MemoryStore, key } from './uikeys';

const enter = () => new Marker('hub');

test('titel: mein kämpfer wartet auf den spielstand', async () => {
  const p = createProfile('Kim', 'judo', defaultAppearance('judo'), 'k1');
  const store = new MemoryStore([p, null, null]);
  let release!: (s: SaveStore) => void;
  const opening = new Promise<SaveStore>((r) => (release = r));
  const ctx = createContext(new MemoryStore(), [null, null, null]);
  const loaded = loadInto(ctx, opening);
  expect(ctx.loading).toBe(true);
  const k = new FakeKeys();
  let s: Screen = new TitleScreen(ctx, enter);
  s = key(s, k, 'Enter');
  expect(s.name).toBe('title');
  const fake = fakeCtx();
  s.draw(fake.ctx);
  expect(fake.texts).toContain('LADE SPIELSTAND …');
  release(store);
  await loaded;
  expect(ctx.loading).toBe(false);
  expect(ctx.store).toBe(store);
  expect(ctx.slots[0]?.name).toBe('Kim');
  s = key(s, k, 'Enter');
  expect(s.name).toBe('slots');
});

test('lokaler speicher: hinweis einmal deutlich auf der platzwahl', async () => {
  const ctx = createContext(new MemoryStore(), [null, null, null]);
  await loadInto(ctx, Promise.resolve(new MemoryStore()));
  const back = () => new Marker('title');
  const fake = fakeCtx();
  new SlotScreen(ctx, enter, back).draw(fake.ctx);
  expect(fake.texts.some((t) => t.includes('nur in diesem Browser'))).toBe(true);
  fake.reset();
  new SlotScreen(ctx, enter, back).draw(fake.ctx);
  expect(fake.texts.some((t) => t.includes('nur in diesem Browser'))).toBe(false);
});

test('datenbank-speicher: kein hinweis', async () => {
  const db: SaveStore = { kind: 'db', load: async () => [null, null, null], saveSlot: async () => {} };
  const ctx = createContext(new MemoryStore(), [null, null, null]);
  await loadInto(ctx, Promise.resolve(db));
  expect(ctx.notice).toBeNull();
  const fake = fakeCtx();
  new SlotScreen(ctx, enter, () => new Marker('title')).draw(fake.ctx);
  expect(fake.texts.some((t) => t.includes('nur in diesem Browser'))).toBe(false);
});

test('laden schlägt fehl: spiel bleibt bedienbar mit leeren plätzen', async () => {
  const broken: SaveStore = { kind: 'local', load: async () => { throw new Error('kaputt'); }, saveSlot: async () => {} };
  const ctx = createContext(new MemoryStore(), [null, null, null]);
  await loadInto(ctx, Promise.resolve(broken));
  expect(ctx.loading).toBe(false);
  expect(ctx.slots).toEqual([null, null, null]);
});

test('lokaler speicher: nach dem neu laden kommt der hinweis nicht noch einmal', async () => {
  const memory = new Map<string, string>();
  const kv = { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v) };
  const back = () => new Marker('title');
  const ctx = createContext(new MemoryStore(), [null, null, null], kv);
  await loadInto(ctx, Promise.resolve(new MemoryStore()));
  expect(ctx.notice).not.toBeNull();
  new SlotScreen(ctx, enter, back);
  // Neu laden: frischer Zustand, derselbe Browser-Speicher
  const again = createContext(new MemoryStore(), [null, null, null], kv);
  await loadInto(again, Promise.resolve(new MemoryStore()));
  expect(again.notice).toBeNull();
});

test('lokaler speicher: nur geladen, nie angezeigt – dann kommt der hinweis beim nächsten mal', async () => {
  const memory = new Map<string, string>();
  const kv = { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v) };
  const ctx = createContext(new MemoryStore(), [null, null, null], kv);
  await loadInto(ctx, Promise.resolve(new MemoryStore()));
  const again = createContext(new MemoryStore(), [null, null, null], kv);
  await loadInto(again, Promise.resolve(new MemoryStore()));
  expect(again.notice).not.toBeNull();
});

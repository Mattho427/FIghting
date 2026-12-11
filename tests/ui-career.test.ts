import { expect, test } from 'vitest';
import { opponentById } from '../src/career/roster';
import { FIGHT_DAY } from '../src/career/state';
import { acceptOffer, beginDay } from '../src/career/week';
import { createProfile, defaultAppearance } from '../src/progress/profile';
import { HUB_ENTRIES } from '../src/render/hubScene';
import { createContext } from '../src/ui/context';
import { HomeScreen } from '../src/ui/home';
import { HubScreen } from '../src/ui/hub';
import { MorningScreen } from '../src/ui/morning';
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

const textsOf = (s: Screen): string => {
  const f = fakeCtx();
  s.draw(f.ctx);
  return f.texts.join(' | ');
};

test('viertel: die spind-tür ist jetzt das zuhause', () => {
  expect(HUB_ENTRIES).toContain('home');
  expect(HUB_ENTRIES).not.toContain('locker');
});

test('zuhause: schlafen bringt den nächsten tag, morgenmeldung, speichert', () => {
  const { p, store, ctx, k, back } = setup();
  p.career.energy = 10;
  let s: Screen = step(new HomeScreen(ctx, back), k);
  expect(s.name).toBe('home');
  s = key(s, k, 'Enter');
  expect(s.name).toBe('morning');
  expect(p.career.day).toBe(1);
  expect(p.career.energy).toBe(100);
  expect(store.saves.length).toBeGreaterThanOrEqual(1);
  expect(store.saves.at(-1)![1]!.career.day).toBe(1);
  expect(textsOf(s)).toMatch(/DIENSTAG/);
  s = key(s, k, 'Enter');
  expect(s.name).toBe('hub');
});

test('samstag mit zusage: schlafen fragt erst nach', () => {
  const { p, ctx, k, back } = setup();
  beginDay(p);
  acceptOffer(p, 0);
  p.career.day = FIGHT_DAY;
  let s: Screen = step(new HomeScreen(ctx, back), k);
  s = key(s, k, 'Enter');
  expect(s.name).toBe('home');
  expect((s as HomeScreen).confirming).toBe(true);
  expect(textsOf(s)).toMatch(/verpasst/);
  s = key(s, k, 'Escape');
  expect((s as HomeScreen).confirming).toBe(false);
  expect(p.career.day).toBe(FIGHT_DAY);
  s = key(s, k, 'Enter');
  s = key(s, k, 'Enter');
  expect(s.name).toBe('morning');
  expect(p.career.booked).toBeNull();
  expect(p.career.day).toBe(FIGHT_DAY + 1);
});

test('morgenmeldung am montag zeigt das angebot', () => {
  const { p, ctx, k } = setup();
  const s = step(new MorningScreen(ctx, () => new Marker('hub')), k);
  expect(p.career.offers.length).toBe(1);
  const nick = opponentById(p.career.offers[0].opponent)!.nickname;
  const all = textsOf(s);
  expect(all).toMatch(/WOCHE 1/);
  expect(all).toMatch(/MONTAG/);
  expect(all).toContain(nick);
});

test('viertel zeigt wochentag und energie, samstags mit zusage den kampfabend', () => {
  const { p, ctx, k, back } = setup();
  p.career.energy = 70;
  let s: Screen = step(new HubScreen(ctx, back), k);
  let all = textsOf(s);
  expect(all).toMatch(/Montag/);
  expect(all).toMatch(/70/);
  beginDay(p);
  acceptOffer(p, 0);
  p.career.day = FIGHT_DAY;
  s = step(s, k);
  all = textsOf(s);
  expect(all).toMatch(/Samstag/);
  expect(all).toMatch(/Heute Kampfabend/);
});

test('spind ist über zuhause erreichbar und führt zurück ins zuhause', () => {
  const { ctx, k, back } = setup();
  let s: Screen = step(new HomeScreen(ctx, back), k);
  s = key(s, k, 'ArrowDown');
  s = key(s, k, 'Enter');
  expect(s.name).toBe('locker');
  s = key(s, k, 'Escape');
  expect(s.name).toBe('home');
  s = key(s, k, 'Escape');
  expect(s.name).toBe('hub');
});

test('viertel: tür zuhause öffnet das zuhause', () => {
  const { ctx, k, back } = setup();
  let s: Screen = step(new HubScreen(ctx, back, HUB_ENTRIES.indexOf('home')), k);
  s = key(s, k, 'Enter');
  expect(s.name).toBe('home');
});

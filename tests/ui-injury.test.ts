import { expect, test } from 'vitest';
import { injure } from '../src/career/injury';
import { createCareer } from '../src/career/state';
import { acceptOffer, beginDay } from '../src/career/week';
import { createProfile, defaultAppearance } from '../src/progress/profile';
import { createMatchFromDefs } from '../src/sim/match';
import { STYLES } from '../src/sim/styles';
import type { Match } from '../src/sim/types';
import { createContext } from '../src/ui/context';
import { FightNightScreen } from '../src/ui/fightnight';
import { MorningScreen } from '../src/ui/morning';
import { RankingScreen } from '../src/ui/ranking';
import type { FightScreen, Screen } from '../src/ui/screens';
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

/** Kampfabend bis zum Ergebnis; `hurt` bestimmt, was am eigenen Kämpfer hängen bleibt. */
function nightResult(hurt: (m: Match) => void) {
  const env = setup();
  const { p, ctx, k, back } = env;
  beginDay(p);
  acceptOffer(p, 0);
  p.career.day = 5;
  let s: Screen = step(new FightNightScreen(ctx, back), k);
  s = key(s, k, 'Enter');
  s = key(s, k, 'Enter');
  expect(s.name).toBe('fight');
  const f = s as FightScreen;
  const m = createMatchFromDefs(STYLES.boxing, STYLES.boxing, 1);
  hurt(m);
  m.result = { winner: 0, method: 'Entscheidung', round: 3, timeTicks: 0, detail: '' };
  s = f.setup.onEnd(m);
  expect(s.name).toBe('fightnight');
  return { ...env, s };
}

test('nach dem kampf mit verletzung: ergebnis → doc → zurück', () => {
  const { p, k, s: s0 } = nightResult((m) => { m.fighters[0].body = 80; });
  expect(p.career.injuries.map((i) => i.kind)).toEqual(['ribs']);
  let s = step(s0, k, 30);
  s = key(s, k, 'Enter');
  expect(s.name).toBe('doc');
  const t = textsOf(s);
  expect(t).toMatch(/Rippen/);
  expect(t).toMatch(/Mein Rat: \d+ Tage kein Kampf und kein Sparring/);
  expect(t).toMatch(/es ist dein Körper/);
  s = step(s, k, 30);
  s = key(s, k, 'Enter');
  expect(s.name).toBe('hub');
});

test('nach dem kampf ohne verletzung: direkt zurück', () => {
  const { k, s: s0 } = nightResult(() => {});
  let s = step(s0, k, 30);
  s = key(s, k, 'Enter');
  expect(s.name).toBe('hub');
});

test('rangliste: doc nur verletzt, warnung beim angebot, spritze vor dem kampf', () => {
  const { p, ctx, k, back, store } = setup();
  beginDay(p);
  expect((step(new RankingScreen(ctx, back), k) as RankingScreen).actions).not.toContain('doc');
  injure(p.career, 'ribs', 0.5);
  let r = step(new RankingScreen(ctx, back), k) as RankingScreen;
  expect(r.actions).toContain('doc');
  expect(textsOf(r)).toMatch(/Doc: noch 11 Tage Pause/);
  acceptOffer(p, 0);
  let s: Screen = step(new RankingScreen(ctx, back), k);
  r = s as RankingScreen;
  for (let i = 0; i < r.actions.indexOf('doc'); i++) s = key(s, k, 'ArrowDown');
  s = key(s, k, 'Enter');
  expect(s.name).toBe('doc');
  expect(textsOf(s)).toMatch(/Spritze für Samstag/);
  s = step(s, k, 30);
  s = key(s, k, 'Enter'); // Spritze steht oben
  expect(p.career.booked!.numbed).toBe(true);
  expect(store.saves.at(-1)![1]!.career.booked!.numbed).toBe(true);
  expect(textsOf(s)).not.toMatch(/Spritze für Samstag/);
  s = key(s, k, 'Enter');
  expect(s.name).toBe('ranking');
});

test('ohne gebuchten kampf oder nur mit cut: keine spritze', () => {
  const { p, ctx, k, back } = setup();
  injure(p.career, 'cut', 0.5);
  beginDay(p);
  acceptOffer(p, 0);
  let s: Screen = step(new RankingScreen(ctx, back), k);
  const r = s as RankingScreen;
  for (let i = 0; i < r.actions.indexOf('doc'); i++) s = key(s, k, 'ArrowDown');
  s = key(s, k, 'Enter');
  expect(s.name).toBe('doc');
  expect(textsOf(s)).not.toMatch(/Spritze/);
});

test('morgenmeldung zeigt die verletzungen, gegenüberstellung auch', () => {
  const { p, ctx, k, back } = setup();
  injure(p.career, 'leg', 0.5);
  const m = step(new MorningScreen(ctx, back), k);
  expect(textsOf(m)).toMatch(/Verletzt: Bein \(noch 7 Tage\)/);
  acceptOffer(p, 0);
  p.career.booked!.numbed = true;
  p.career.day = 5;
  let s: Screen = step(new FightNightScreen(ctx, back), k);
  s = key(s, k, 'Enter');
  expect(textsOf(s)).toMatch(/angeschlagen: Bein · mit Spritze/);
  s = key(s, k, 'Enter');
  expect((s as FightScreen).match.fighters[0].leg).toBeGreaterThan(0);
});

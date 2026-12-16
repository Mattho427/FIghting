import { describe, expect, test } from 'vitest';
import { readBest } from '../src/modes/survival';
import { readDone } from '../src/modes/challenges';
import { scaleStyle } from '../src/sim/scale';
import { STYLES } from '../src/sim/styles';
import { createContext, type GameContext } from '../src/ui/context';
import { ModesScreen, SurvivalScreen, TournamentScreen } from '../src/ui/modes';
import { FightScreen, type Screen } from '../src/ui/screens';
import { TitleScreen } from '../src/ui/title';
import { fakeCtx } from './fakecanvas';
import { FakeKeys, Marker, MemoryStore, key, step } from './uikeys';

class MemKv {
  data = new Map<string, string>();
  getItem(k: string) { return this.data.get(k) ?? null; }
  setItem(k: string, v: string) { this.data.set(k, v); }
}

const INTRO = 111;
const texts = (s: Screen) => {
  const f = fakeCtx();
  s.draw(f.ctx);
  return f.texts.join(' | ');
};

function setup(): { ctx: GameContext; kv: MemKv; k: FakeKeys } {
  const kv = new MemKv();
  const ctx = createContext(new MemoryStore(), [null, null, null], kv);
  return { ctx, kv, k: new FakeKeys() };
}

/** Kampf zu Ende bringen: `loser` fällt um, dann bis zum Ergebnis und mit Enter weiter. */
function finish(s: Screen, k: FakeKeys, loser: 0 | 1, prep?: (f: FightScreen) => void): Screen {
  expect(s.name).toBe('fight');
  let cur = step(s, k, INTRO);
  const f = cur as FightScreen;
  prep?.(f);
  f.match.fighters[loser].health = 0;
  for (let i = 0; i < 900 && cur.name === 'fight'; i++) cur = step(cur, k);
  expect(cur.name).toBe('result');
  cur = step(cur, k, 40);
  return key(cur, k, 'Enter');
}

describe('titel', () => {
  test('spielmodi ist der letzte eintrag, zeigt die vier modi', () => {
    const { ctx, k } = setup();
    let s: Screen = new TitleScreen(ctx, () => new Marker('hub'));
    expect(texts(s)).toContain('SPIELMODI');
    s = key(s, k, 'ArrowUp');
    s = key(s, k, 'Enter');
    expect(s.name).toBe('modes');
    for (const t of ['TURNIER', 'ÜBERLEBEN', 'HERAUSFORDERUNGEN', 'ZWEI SPIELER']) expect(texts(s)).toContain(t);
    s = key(s, k, 'Escape');
    expect(s.name).toBe('title');
  });
});

describe('turnier', () => {
  test('stil wählen, baum, viertelfinale gewinnen, halbfinale', () => {
    const { ctx, k } = setup();
    let s: Screen = new ModesScreen(ctx, () => new Marker('title'));
    s = key(s, k, 'Enter');
    expect(s.name).toBe('select');
    s = key(s, k, 'Enter');
    expect(s.name).toBe('tournament');
    expect(texts(s)).toContain('VIERTELFINALE');
    s = key(s, k, 'Enter');
    const f = s as FightScreen;
    expect(f.mode).toBe('tournament');
    expect(f.aiReaction).toBe(16);
    const opp = f.setup.p2;
    expect(opp.stats).toEqual(scaleStyle(STYLES[opp.id]!, 0.85).stats);
    s = finish(s, k, 1);
    expect(s.name).toBe('tournament');
    expect((s as TournamentScreen).tournament.round).toBe(1);
    expect(texts(s)).toContain('HALBFINALE');
    s = key(s, k, 'Enter');
    expect((s as FightScreen).aiReaction).toBe(13);
  });

  test('niederlage: ausgeschieden, enter zurück zu den modi', () => {
    const { ctx, k } = setup();
    let s: Screen = new ModesScreen(ctx, () => new Marker('title'));
    s = key(s, k, 'Enter');
    s = key(s, k, 'Enter');
    s = key(s, k, 'Enter');
    s = finish(s, k, 0);
    expect(s.name).toBe('tournament');
    expect(texts(s)).toContain('AUSGESCHIEDEN');
    s = key(s, k, 'Enter');
    expect(s.name).toBe('modes');
  });
});

describe('überleben', () => {
  test('leben trägt sich, siege zählen, bestwert wird gemerkt', () => {
    const { ctx, kv, k } = setup();
    let s: Screen = new ModesScreen(ctx, () => new Marker('title'));
    s = key(s, k, 'ArrowDown');
    s = key(s, k, 'Enter');
    s = key(s, k, 'Enter');
    expect(s.name).toBe('survival');
    expect(texts(s)).toContain('KAMPF 1');
    s = key(s, k, 'Enter');
    expect((s as FightScreen).mode).toBe('survival');
    expect((s as FightScreen).match.config.rounds).toBe(1);
    s = finish(s, k, 1, (f) => { f.match.fighters[0].health = 40; });
    expect(s.name).toBe('survival');
    expect((s as SurvivalScreen).wins).toBe(1);
    expect((s as SurvivalScreen).health).toBe(65);
    expect(texts(s)).toContain('KAMPF 2');
    s = key(s, k, 'Enter');
    expect((s as FightScreen).match.fighters[0].health).toBe(65);
    s = finish(s, k, 0);
    expect(texts(s)).toContain('ENDE');
    expect(readBest(kv)).toBe(1);
    s = key(s, k, 'Enter');
    expect(s.name).toBe('modes');
  });
});

describe('herausforderungen', () => {
  test('geschafft wird gemerkt und mit haken gezeigt', () => {
    const { ctx, kv, k } = setup();
    let s: Screen = new ModesScreen(ctx, () => new Marker('title'));
    s = key(s, k, 'ArrowDown');
    s = key(s, k, 'ArrowDown');
    s = key(s, k, 'Enter');
    expect(s.name).toBe('challenges');
    expect(texts(s)).toContain('Nur mit den Beinen');
    s = key(s, k, 'Enter');
    const f = s as FightScreen;
    expect(f.mode).toBe('challenge');
    expect(f.match.fighters[0].style.id).toBe('taekwondo');
    expect(f.match.fighters[1].style.id).toBe('boxing');
    s = finish(s, k, 1);
    expect(s.name).toBe('challenges');
    expect(texts(s)).toContain('GESCHAFFT!');
    expect(readDone(kv).has('kicksOnly')).toBe(true);
    expect(texts(s)).toContain('✓');
  });

  test('abbruch in der pause zählt nicht', () => {
    const { ctx, kv, k } = setup();
    let s: Screen = new ModesScreen(ctx, () => new Marker('title'));
    s = key(s, k, 'ArrowDown');
    s = key(s, k, 'ArrowDown');
    s = key(s, k, 'Enter');
    s = key(s, k, 'ArrowDown');
    s = key(s, k, 'Enter');
    expect((s as FightScreen).match.fighters[0].style.id).toBe('muaythai');
    s = step(s, k, INTRO);
    s = key(s, k, 'Escape');
    s = key(s, k, 'KeyQ');
    expect(s.name).toBe('challenges');
    expect(readDone(kv).size).toBe(0);
    expect(texts(s)).toContain('Abgebrochen.');
  });
});

describe('zwei spieler', () => {
  test('beide wählen, kampf ohne ki, danach wieder die auswahl', () => {
    const { ctx, k } = setup();
    let s: Screen = new ModesScreen(ctx, () => new Marker('title'));
    s = key(s, k, 'ArrowUp');
    s = key(s, k, 'Enter');
    expect(texts(s)).toContain('SPIELER 1: WÄHLE DEINEN STIL');
    s = key(s, k, 'Enter');
    s = key(s, k, 'Enter');
    const f = s as FightScreen;
    expect(f.setup.versus).toBe(true);
    expect(f.setup.names).toEqual(['SPIELER 1', 'SPIELER 2']);
    s = finish(s, k, 1);
    expect(s.name).toBe('select');
    expect(texts(s)).toContain('SPIELER 1: WÄHLE DEINEN STIL');
  });
});

test('zurück aus einem modus: derselbe eintrag ist wieder gewählt', () => {
  const { ctx, k } = setup();
  let s: Screen = new ModesScreen(ctx, () => new Marker('title'));
  s = key(s, k, 'ArrowDown');
  s = key(s, k, 'ArrowDown');
  s = key(s, k, 'Enter');
  expect(s.name).toBe('challenges');
  s = key(s, k, 'Escape');
  s = key(s, k, 'ArrowDown');
  s = key(s, k, 'Enter');
  expect(texts(s)).toContain('SPIELER 1: WÄHLE DEINEN STIL');
});

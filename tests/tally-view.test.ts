import { describe, expect, test } from 'vitest';
import { outcomeOf } from '../src/career/night';
import { createCareer } from '../src/career/state';
import { acceptOffer, beginDay } from '../src/career/week';
import { createProfile, defaultAppearance } from '../src/progress/profile';
import { drawTallySheet, tallyGroups, tallyNote } from '../src/render/tallysheet';
import { applyHit } from '../src/sim/damage';
import { createMatch, createMatchFromDefs } from '../src/sim/match';
import { STYLES } from '../src/sim/styles';
import { emptyTally, type Tally } from '../src/sim/tally';
import { createContext } from '../src/ui/context';
import { FightNightScreen } from '../src/ui/fightnight';
import { FightScreen, ResultScreen, quickSetup, type Screen } from '../src/ui/screens';
import { fakeCtx } from './fakecanvas';
import { FakeKeys, Marker, MemoryStore, key, step } from './uikeys';

const T = (o: Partial<Tally>): Tally => ({ ...emptyTally(), ...o });
const textsOf = (s: { draw(ctx: CanvasRenderingContext2D): void }): string => {
  const f = fakeCtx();
  s.draw(f.ctx);
  return f.texts.join(' | ');
};

describe('strichliste', () => {
  test('fünferbündel bis 20, darüber die zahl', () => {
    expect(tallyGroups(0)).toEqual({ groups: 0, rest: 0 });
    expect(tallyGroups(4)).toEqual({ groups: 0, rest: 4 });
    expect(tallyGroups(5)).toEqual({ groups: 1, rest: 0 });
    expect(tallyGroups(7)).toEqual({ groups: 1, rest: 2 });
    expect(tallyGroups(20)).toEqual({ groups: 4, rest: 0 });
    expect(tallyGroups(21)).toBeNull();
  });

  test('bemerkung: erste passende regel', () => {
    expect(tallyNote(T({ thrown: 40, landed: 9 }), T({ leg: 9, td: 3 }))).toBe('Zu viel ins Leere.');
    expect(tallyNote(T({ thrown: 40, landed: 20, leg: 2 }), T({ leg: 6, td: 3 }))).toBe('Die Lowkicks! Bein hoch, checken.');
    expect(tallyNote(T({ thrown: 40, landed: 20, leg: 6 }), T({ leg: 6, td: 2 }))).toBe('Er bringt dich zu leicht runter.');
    expect(tallyNote(T({ thrown: 40, landed: 20, head: 8, body: 1 }), T({ landed: 30 }))).toBe('Nur Kopf – geh auch zum Körper.');
    expect(tallyNote(T({ thrown: 40, landed: 20, head: 8, body: 2 }), T({ landed: 30 }))).toBe('Er war fleißiger.');
    expect(tallyNote(T({ thrown: 9, landed: 2 }), T({ landed: 1 }))).toBe('Mehr getroffen als er. Gut.');
    expect(tallyNote(T({}), T({}))).toBe('Ausgeglichen.');
  });

  test('der zettel schreibt kopf, spalten und zahlen', () => {
    const f = fakeCtx();
    drawTallySheet(f.ctx, 960, 400, 'Runde 1', T({ thrown: 34, landed: 12, head: 23, tdTry: 3, td: 1 }), T({ thrown: 30, landed: 9 }), 'Er war fleißiger.');
    const t = f.texts.join(' | ');
    for (const s of ['Runde 1', 'Du', 'Er', 'Schläge', 'Kopf', 'Körper', 'Bein', 'Takedowns', '12 von 34', '9 von 30', '1 von 3', '0 von 0', '23', 'Er war fleißiger.']) expect(t).toContain(s);
  });
});

describe('der zettel im kampf', () => {
  test('in der rundenpause: die eben beendete runde', () => {
    const s = new FightScreen({ ...quickSetup('kickboxing', 'boxing', 4), mode: 'quick' });
    const m = s.match;
    applyHit(m, 0, m.fighters[0].style.moves.j!, 1, { blocked: false, counter: false });
    expect(textsOf(s)).not.toContain('Takedowns');
    m.phase = 'roundBreak';
    m.breakTicks = m.config.breakTicks - 40;
    const t = textsOf(s);
    expect(t).toContain('Runde 1');
    expect(t).toContain('1 von 0');
  });

  test('nach dem kampf: gesamt mit bemerkung', () => {
    const s = new FightScreen({ ...quickSetup('kickboxing', 'boxing', 4), mode: 'quick' });
    s.match.result = { winner: 0, method: 'KO', round: 1, timeTicks: 600, detail: '' };
    const t = textsOf(new ResultScreen(s));
    expect(t).toContain('Gesamt');
    expect(t).toContain('Ausgeglichen.');
  });

  test('karriere: das ergebnis trägt den zettel beider seiten', () => {
    const m = createMatch('kickboxing', 'boxing', 1);
    applyHit(m, 1, m.fighters[1].style.moves.j!, 1, { blocked: false, counter: false });
    m.result = { winner: 1, method: 'KO', round: 1, timeTicks: 600, detail: '' };
    const o = outcomeOf(m);
    expect(o.tally![0]).toEqual(emptyTally());
    expect(o.tally![1]).toMatchObject({ landed: 1, head: 1 });
  });
});

function night() {
  const p = createProfile('Kim', 'boxing', defaultAppearance('boxing'), 'k1');
  p.career = createCareer(1);
  const ctx = createContext(new MemoryStore([p, null, null]), [p, null, null]);
  ctx.active = 0;
  beginDay(p);
  acceptOffer(p, 0);
  p.career.day = 5;
  return { p, ctx, k: new FakeKeys(), back: () => new Marker('hub') };
}

describe('der zettel am kampfabend', () => {
  test('nach dem karrierekampf liegt der zettel im ergebnis', () => {
    const { ctx, k, back } = night();
    let s: Screen = step(new FightNightScreen(ctx, back), k);
    s = key(s, k, 'Enter');
    s = key(s, k, 'Enter');
    const m = createMatchFromDefs(STYLES.boxing, STYLES.boxing, 1);
    m.result = { winner: 0, method: 'Entscheidung', round: 3, timeTicks: 0, detail: '' };
    s = (s as FightScreen).setup.onEnd(m);
    const t = textsOf(s);
    expect(t).toContain('Gesamt');
    expect(t).toContain('0 von 0');
  });

  test('abgebrochener kampf: kein zettel', () => {
    const { p, ctx, back } = night();
    p.career.booked!.started = true;
    expect(textsOf(new FightNightScreen(ctx, back))).not.toContain('Gesamt');
  });
});

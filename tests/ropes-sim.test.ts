import { NO_INTENT, emptyButtons, makeIntent, type Buttons, type Intent } from '../src/core/input';
import { ARENA_LEFT, ARENA_RIGHT, MIN_SEPARATION } from '../src/sim/constants';
import { createMatch, stepMatch } from '../src/sim/match';
import { atRopes, pivotFrames, resolveStrike, stanceMult, SWITCH_FRAMES } from '../src/sim/standup';
import type { Match, MatchEvent, MoveDef } from '../src/sim/types';

/** Ein Tick, in dem Seite 0 die Tasten `keys` neu drückt. */
function press(...keys: (keyof Buttons)[]): Intent {
  const now = emptyButtons();
  for (const k of keys) now[k] = true;
  return makeIntent(emptyButtons(), now);
}

function run(m: Match, first: Intent, ticks: number): MatchEvent[] {
  const seen: MatchEvent[] = [];
  stepMatch(m, [first, NO_INTENT]);
  seen.push(...m.events);
  for (let i = 0; i < ticks; i++) {
    stepMatch(m, [NO_INTENT, NO_INTENT]);
    seen.push(...m.events);
  }
  return seen;
}

function place(m: Match, x0: number, x1: number): void {
  m.fighters[0].x = x0;
  m.fighters[1].x = x1;
  m.fighters[0].facing = x1 > x0 ? 1 : -1;
  m.fighters[1].facing = x1 > x0 ? -1 : 1;
}

function activeStrike(move: MoveDef) {
  return { kind: 'strike' as const, move, frame: move.startup, startup: move.startup, total: 40, connected: false };
}

describe('seile und herausdrehen', () => {
  test('seile: in den seilen nur mit rücken zur grenze', () => {
    const m = createMatch('boxing', 'boxing', 1);
    const [a, b] = m.fighters;
    place(m, 150, 300);
    expect(atRopes(a, b)).toBe(true);
    place(m, 150, 100);
    expect(atRopes(a, b)).toBe(false);
    place(m, 200, 300);
    expect(atRopes(a, b)).toBe(false);
    place(m, ARENA_RIGHT - 5, ARENA_RIGHT - 200);
    expect(atRopes(a, b)).toBe(true);
  });

  test('herausdrehen: w in den seilen tauscht die seite', () => {
    const m = createMatch('boxing', 'boxing', 1);
    place(m, 150, 220);
    const [a, b] = m.fighters;
    const before = a.stamina;
    const seen = run(m, press('up'), pivotFrames(a) + 1);
    expect(seen.some((e) => e.type === 'pivot')).toBe(true);
    expect(a.x).toBeGreaterThan(b.x);
    expect(a.facing).toBe(-1);
    expect(b.facing).toBe(1);
    expect(before - a.stamina).toBeGreaterThanOrEqual(4);
    for (const f of m.fighters) {
      expect(f.x).toBeGreaterThanOrEqual(ARENA_LEFT);
      expect(f.x).toBeLessThanOrEqual(ARENA_RIGHT);
    }
  });

  test('herausdrehen: in der ecke mit gegner dicht dran bleibt alles in der arena', () => {
    for (const [x0, x1] of [[ARENA_LEFT + 2, ARENA_LEFT + 2 + MIN_SEPARATION], [ARENA_RIGHT - 2, ARENA_RIGHT - 2 - MIN_SEPARATION]]) {
      const m = createMatch('boxing', 'boxing', 1);
      place(m, x0, x1);
      run(m, press('up'), pivotFrames(m.fighters[0]) + 2);
      const [a, b] = m.fighters;
      expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(MIN_SEPARATION);
      for (const f of m.fighters) {
        expect(f.x).toBeGreaterThanOrEqual(ARENA_LEFT);
        expect(f.x).toBeLessThanOrEqual(ARENA_RIGHT);
      }
      // Seiten getauscht, Blick zueinander
      expect(Math.sign(a.x - b.x)).toBe(Math.sign(x0 - x1) * -1);
      expect(a.facing).toBe(b.x > a.x ? 1 : -1);
      expect(b.facing).toBe(a.x > b.x ? 1 : -1);
    }
  });

  test('herausdrehen: ist konteranfällig', () => {
    const m = createMatch('boxing', 'boxing', 1);
    const [a, b] = m.fighters;
    const cross = b.style.moves.k;
    place(m, 150, 150 + cross.reach * 0.7);
    stepMatch(m, [press('up'), NO_INTENT]);
    expect(a.action.kind).toBe('pivot');
    b.action = activeStrike(cross);
    resolveStrike(m, b, a);
    expect(m.events.some((e) => e.type === 'counter')).toBe(true);
  });
});

describe('auslage', () => {
  test('auslage: w in der mitte wechselt nach 10 ticks', () => {
    const m = createMatch('boxing', 'boxing', 1);
    place(m, 500, 800);
    const a = m.fighters[0];
    run(m, press('up'), 4);
    expect(a.stance).toBe('ortho');
    const seen = run(m, NO_INTENT, SWITCH_FRAMES);
    expect(a.stance).toBe('south');
    expect(seen.some((e) => e.type === 'stanceSwitch')).toBe(true);
    expect(seen.some((e) => e.type === 'pivot')).toBe(false);
  });

  test('auslage: offene auslage – k und tritte +10 %, j −10 %', () => {
    const m = createMatch('muaythai', 'boxing', 1);
    const [a, b] = m.fighters;
    const mv = a.style.moves;
    expect(stanceMult(a, b, mv.k)).toBe(1);
    b.stance = 'south';
    expect(stanceMult(a, b, mv.j)).toBeCloseTo(0.9, 5);
    expect(stanceMult(a, b, mv.k)).toBeCloseTo(1.1, 5);
    expect(stanceMult(a, b, mv.l!)).toBeCloseTo(1.1, 5);
    expect(stanceMult(a, b, mv.downK!)).toBeCloseTo(1.1, 5); // Teep ist ein Tritt

    const dmg = (south: boolean) => {
      const x = createMatch('boxing', 'boxing', 1);
      const [p, q] = x.fighters;
      if (south) q.stance = 'south';
      place(x, 500, 500 + p.style.moves.k.reach * 0.7);
      p.action = activeStrike(p.style.moves.k);
      resolveStrike(x, p, q);
      return 100 - q.health;
    };
    expect(dmg(true) / dmg(false)).toBeCloseTo(1.1, 5);
  });
});

import { NO_INTENT, emptyButtons, makeIntent, type Buttons, type Intent } from '../src/core/input';
import { createMatch, stepMatch } from '../src/sim/match';
import { resolveStrike } from '../src/sim/standup';
import type { Match, MatchEvent } from '../src/sim/types';

function buttons(...keys: (keyof Buttons)[]): Buttons {
  const b = emptyButtons();
  for (const k of keys) b[k] = true;
  return b;
}

/** Seite 0 drückt S + J (S schon gehalten). */
const FEINT: Intent = makeIntent(buttons('down'), buttons('down', 'light'));
const JAB: Intent = makeIntent(emptyButtons(), buttons('light'));
const BLOCK_START: Intent = makeIntent(emptyButtons(), buttons('block'));
const BLOCK_HOLD: Intent = makeIntent(buttons('block'), buttons('block'));

function setup(): Match {
  const m = createMatch('boxing', 'boxing', 1);
  m.fighters[0].x = 500;
  m.fighters[1].x = 570;
  return m;
}

describe('finten', () => {
  test('finte: s+j macht keinen schaden und dauert ~10 ticks', () => {
    const m = setup();
    stepMatch(m, [FEINT, NO_INTENT]);
    expect(m.fighters[0].action.kind).toBe('feint');
    let ticks = 1;
    while (m.fighters[0].action.kind === 'feint' && ticks < 40) {
      stepMatch(m, [NO_INTENT, NO_INTENT]);
      ticks++;
    }
    expect(ticks).toBeGreaterThanOrEqual(8);
    expect(ticks).toBeLessThanOrEqual(13);
    expect(m.fighters[1].health).toBe(100);
  });

  test('finte: wer darauf blockt, ist 24 ticks offen', () => {
    const m = setup();
    const seen: MatchEvent[] = [];
    stepMatch(m, [FEINT, NO_INTENT]);
    stepMatch(m, [NO_INTENT, NO_INTENT]);
    stepMatch(m, [NO_INTENT, BLOCK_START]);
    while (m.fighters[0].action.kind === 'feint') {
      stepMatch(m, [NO_INTENT, BLOCK_HOLD]);
      seen.push(...m.events);
    }
    const fooled = seen.find((e) => e.type === 'feinted');
    expect(fooled?.side).toBe(0);
    expect(fooled?.text).toBe('GETÄUSCHT!');
    const d = m.fighters[1];
    expect(d.openUntil).toBe(m.tick + 24);
    expect(d.action.kind).toBe('block');
    // ein Cross trifft trotz Block als Konter
    const cross = m.fighters[0].style.moves.k;
    m.fighters[0].action = { kind: 'strike', move: cross, frame: cross.startup, startup: cross.startup, total: 40, connected: false };
    m.events = [];
    resolveStrike(m, m.fighters[0], d);
    expect(m.events.some((e) => e.type === 'counter')).toBe(true);
    expect(m.events.some((e) => e.type === 'block')).toBe(false);
  });

  test('finte: wer schon vorher blockte, ist nicht getäuscht', () => {
    const m = setup();
    stepMatch(m, [NO_INTENT, BLOCK_START]);
    for (let i = 0; i < 20; i++) stepMatch(m, [NO_INTENT, BLOCK_HOLD]);
    const seen: MatchEvent[] = [];
    stepMatch(m, [FEINT, BLOCK_HOLD]);
    while (m.fighters[0].action.kind === 'feint') {
      stepMatch(m, [NO_INTENT, BLOCK_HOLD]);
      seen.push(...m.events);
    }
    expect(seen.some((e) => e.type === 'feinted')).toBe(false);
    expect(m.fighters[1].openUntil).toBeLessThan(m.tick);
  });

  test('finte: s+j ist kein jab mehr, j allein schon', () => {
    const m = setup();
    stepMatch(m, [JAB, NO_INTENT]);
    expect(m.fighters[0].action.kind).toBe('strike');
    const n = setup();
    stepMatch(n, [FEINT, NO_INTENT]);
    expect(n.fighters[0].action.kind).toBe('feint');
  });
});

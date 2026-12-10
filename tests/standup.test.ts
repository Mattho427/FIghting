import { createMatch } from '../src/sim/match';
import { ARENA_LEFT, ARENA_RIGHT, MIN_SEPARATION } from '../src/sim/constants';
import { IDLE, intent, place, run, tap } from './helpers';

describe('distanz', () => {
  test('jab trifft in reichweite und senkt gesundheit', () => {
    const m = createMatch('boxing', 'bjj', 1);
    place(m, 500, 580);
    const ev = run(m, 30, tap({ light: true }));
    expect(m.fighters[1].health).toBeLessThan(100);
    expect(ev.some((e) => e.type === 'hit' && e.side === 0)).toBe(true);
  });

  test('jab außer reichweite verfehlt', () => {
    const m = createMatch('boxing', 'bjj', 1);
    place(m, 400, 700);
    const ev = run(m, 30, tap({ light: true }));
    expect(m.fighters[1].health).toBe(100);
    expect(ev.some((e) => e.type === 'whiff' && e.side === 0)).toBe(true);
  });

  test('block reduziert schaden auf 40%', () => {
    const open = createMatch('boxing', 'bjj', 1);
    place(open, 500, 580);
    run(open, 40, tap({ heavy: true }));
    const guarded = createMatch('boxing', 'bjj', 1);
    place(guarded, 500, 580);
    run(guarded, 40, tap({ heavy: true }), intent({ block: true }));
    const lossOpen = 100 - open.fighters[1].health;
    const lossGuarded = 100 - guarded.fighters[1].health;
    expect(lossOpen).toBeGreaterThan(0);
    expect(lossGuarded / lossOpen).toBeCloseTo(0.4, 2);
  });

  test('ducken lässt hohe schläge verfehlen, mittlere treffen', () => {
    const high = createMatch('boxing', 'boxing', 1);
    place(high, 500, 570);
    run(high, 20, IDLE, intent({ down: true }));
    run(high, 30, tap({ light: true }), intent({ down: true }));
    expect(high.fighters[1].health).toBe(100);

    const mid = createMatch('boxing', 'boxing', 1);
    place(mid, 500, 560);
    run(mid, 20, IDLE, intent({ down: true }));
    run(mid, 30, tap({ heavy: true }, { down: true }), intent({ down: true }));
    expect(mid.fighters[1].health).toBeLessThan(100);
  });

  test('schlag kostet ausdauer', () => {
    const m = createMatch('boxing', 'bjj', 1);
    place(m, 300, 800);
    run(m, 2, tap({ heavy: true }));
    expect(m.fighters[0].stamina).toBeLessThan(100);
  });

  test('kämpfer laufen nicht durcheinander', () => {
    const m = createMatch('boxing', 'bjj', 1);
    run(m, 200, intent({ right: true }), intent({ left: true }));
    expect(m.fighters[1].x - m.fighters[0].x).toBeGreaterThanOrEqual(MIN_SEPARATION - 0.001);
  });

  test('rand hält kämpfer in der arena', () => {
    const m = createMatch('boxing', 'bjj', 1);
    run(m, 600, intent({ left: true }), intent({ right: true }));
    expect(m.fighters[0].x).toBeGreaterThanOrEqual(ARENA_LEFT);
    expect(m.fighters[1].x).toBeLessThanOrEqual(ARENA_RIGHT);
    // Gegen die Wand gedrückt und weggeschoben: niemand verlässt die Arena
    place(m, ARENA_LEFT + 5, ARENA_LEFT + 60);
    run(m, 100, intent({ left: true }), intent({ left: true }));
    expect(m.fighters[0].x).toBeGreaterThanOrEqual(ARENA_LEFT);
    expect(m.fighters[1].x - m.fighters[0].x).toBeGreaterThanOrEqual(MIN_SEPARATION - 0.001);
  });

  test('treffer in der startup-phase unterbricht den angriff', () => {
    const m = createMatch('boxing', 'bjj', 1);
    place(m, 500, 580);
    // BJJ startet den langsamen Overhand, Boxer jabbt im selben Tick
    const ev = run(m, 40, tap({ light: true }), tap({ heavy: true }));
    expect(ev.some((e) => e.type === 'counter' && e.side === 0)).toBe(true);
    expect(m.fighters[0].health).toBe(100);
  });
});

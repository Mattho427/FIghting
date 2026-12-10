import { emptyButtons, makeIntent } from '../src/core/input';
import { random } from '../src/core/rng';
import { FixedLoop } from '../src/core/loop';

describe('input', () => {
  test('makeIntent setzt pressed nur bei flanke', () => {
    const prev = emptyButtons();
    const now = { ...emptyButtons(), light: true };
    const first = makeIntent(prev, now);
    expect(first.pressed.light).toBe(true);
    expect(first.held.light).toBe(true);
    const second = makeIntent(now, now);
    expect(second.pressed.light).toBe(false);
    expect(second.held.light).toBe(true);
  });
});

describe('rng', () => {
  test('gleicher seed gleiche folge, werte in [0,1)', () => {
    const a = { seed: 42 };
    const b = { seed: 42 };
    for (let i = 0; i < 100; i++) {
      const x = random(a);
      expect(x).toBe(random(b));
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
});

describe('loop', () => {
  test('advance(50) macht 3 ticks und trägt den rest', () => {
    let ticks = 0;
    const loop = new FixedLoop(() => ticks++, () => {});
    expect(loop.advance(50)).toBe(3);
    expect(loop.advance(10)).toBe(0);
    expect(loop.advance(7)).toBe(1); // 10 + 7 ≥ 16.67: Rest wurde übertragen
    expect(ticks).toBe(4);
  });
  test('advance(1000) macht höchstens 5 ticks', () => {
    const loop = new FixedLoop(() => {}, () => {});
    expect(loop.advance(1000)).toBe(5);
  });
});

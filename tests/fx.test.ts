import { describe, expect, test } from 'vitest';
import { FLOOR_Y } from '../src/render/arena';
import { Fx, MAX_STAINS, bloodDrops, impactY } from '../src/render/fx';
import { fakeCtx } from './fakecanvas';

/** Fester Zufall für die Tests. */
function seq(seed = 1): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

describe('treffer-effekte', () => {
  test('fx: blitz auf der höhe der trefferart', () => {
    expect(impactY('straight')).toBe(172);
    expect(impactY('hook')).toBe(172);
    expect(impactY('body')).toBe(118);
    expect(impactY('low')).toBe(48);
    const fx = new Fx(seq());
    fx.impact(500, FLOOR_Y - impactY('body'), 4, false);
    expect(fx.flashes.length).toBe(1);
    expect(fx.flashes[0].y).toBe(FLOOR_Y - 118);
    expect(fx.flashes[0].r).toBe(14 + 3 * 4);
    fx.impact(500, 400, 20, true);
    expect(fx.flashes[1].r).toBeLessThanOrEqual(40);
    for (let i = 0; i < 8; i++) fx.step();
    expect(fx.flashes.length).toBe(0);
  });

  test('fx: tropfen werden flecken auf der matte', () => {
    const fx = new Fx(seq());
    for (let i = 0; i < 5; i++) fx.drop(600, FLOOR_Y - 170, 2, -3, false);
    expect(fx.flying).toBe(5);
    for (let i = 0; i < 60; i++) fx.step();
    expect(fx.flying).toBe(0);
    expect(fx.stainCount).toBe(5);
    for (const s of fx.stains) {
      expect(s.y).toBeGreaterThanOrEqual(FLOOR_Y - 20);
      expect(s.y).toBeLessThanOrEqual(FLOOR_Y + 30);
    }
  });

  test(`fx: höchstens ${MAX_STAINS} flecken`, () => {
    expect(MAX_STAINS).toBe(60);
    const fx = new Fx(seq());
    for (let n = 0; n < 10; n++) {
      for (let i = 0; i < 20; i++) fx.drop(300 + n * 40, FLOOR_Y - 170, 1, -2, n % 2 === 0);
      for (let i = 0; i < 60; i++) fx.step();
    }
    expect(fx.stainCount).toBe(60);
    // die ältesten fliegen raus: die letzten Flecken stammen von der letzten Welle
    expect(fx.stains[fx.stains.length - 1].x).toBeGreaterThan(600);
  });

  test('fx: neue runde macht flecken blasser', () => {
    const fx = new Fx(seq());
    fx.drop(600, FLOOR_Y - 170, 1, -2, true);
    for (let i = 0; i < 60; i++) fx.step();
    const a = fx.stains[0].alpha;
    fx.newRound();
    expect(fx.stains[0].alpha).toBeCloseTo(a * 0.6, 5);
    const f = fakeCtx();
    fx.drawFloor(f.ctx);
    fx.draw(f.ctx);
    expect(f.draws()).toBeGreaterThan(0);
  });

  test('fx: blut nur bei sehr starken treffern', () => {
    expect(bloodDrops(2, false)).toBe(0);
    expect(bloodDrops(4, false)).toBe(0);
    expect(bloodDrops(3, true)).toBe(0);
    expect(bloodDrops(4, true)).toBeGreaterThanOrEqual(2);
    for (const s of [5, 6, 8, 12, 30]) {
      expect(bloodDrops(s, false)).toBeGreaterThanOrEqual(2);
      expect(bloodDrops(s, false)).toBeLessThanOrEqual(4);
    }
  });
});

describe('schweißnebel', () => {
  test('nebel: stärke 4 gibt 7 wolken, die in schlagrichtung fliegen', () => {
    for (const dir of [1, -1] as const) {
      const fx = new Fx(seq(3));
      fx.mist(500, 300, dir, 4);
      expect(fx.mistCount).toBe(7);
      for (let i = 0; i < 6; i++) fx.step();
      expect(fx.mistPuffs.every((p) => (p.x - 500) * dir > 0)).toBe(true);
    }
  });

  test('nebel: nach 22 ticks verflogen, nie mehr als 40', () => {
    const fx = new Fx(seq(4));
    for (let i = 0; i < 10; i++) fx.mist(500, 300, 1, 9);
    expect(fx.mistCount).toBe(40);
    for (let i = 0; i < 22; i++) fx.step();
    expect(fx.mistCount).toBe(0);
  });

  test('nebel: wird gezeichnet und wächst', () => {
    const fx = new Fx(seq(5));
    fx.mist(500, 300, 1, 4);
    const r0 = fx.mistPuffs[0].r;
    fx.step();
    expect(fx.mistPuffs[0].r).toBeGreaterThan(r0);
    const f = fakeCtx();
    fx.draw(f.ctx);
    expect(f.calls.fill ?? 0).toBeGreaterThanOrEqual(7);
  });
});

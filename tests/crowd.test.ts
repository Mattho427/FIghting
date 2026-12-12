import { describe, expect, test } from 'vitest';
import { crowdLift, drawArena, makeCrowd } from '../src/render/arena';
import { FightScreen, quickSetup } from '../src/ui/screens';
import { fakeCtx } from './fakecanvas';

describe('zuschauer', () => {
  test('zuschauer: gleich bei jedem aufbau, mindestens 6 verschiedene shirtfarben und alle drei kopfbedeckungen', () => {
    const a = makeCrowd();
    const b = makeCrowd();
    expect(a).toEqual(b);
    expect(new Set(a.map((c) => c.shirt)).size).toBeGreaterThanOrEqual(6);
    expect(new Set(a.map((c) => c.skin)).size).toBeGreaterThanOrEqual(3);
    expect(new Set(a.map((c) => c.hat))).toEqual(new Set(['none', 'cap', 'hood']));
  });

  test('zuschauer: cheer hebt die vordere reihe', () => {
    expect(crowdLift(0, 1)).toBe(12);
    expect(crowdLift(0, 0.5)).toBe(6);
    expect(crowdLift(1, 1)).toBe(0);
    expect(crowdLift(2, 1)).toBe(0);
    const calm = fakeCtx();
    const loud = fakeCtx();
    drawArena(calm.ctx, 50, 0.2, 1);
    drawArena(loud.ctx, 50, 0.2, 1, { cheer: 1 });
    expect(loud.sum()).not.toBe(calm.sum());
  });

  test('zuschauer: außerhalb der kamera wird nicht gezeichnet', () => {
    const all = fakeCtx();
    const part = fakeCtx();
    drawArena(all.ctx, 50, 0.2, 1);
    drawArena(part.ctx, 50, 0.2, 1, { view: [500, 780] });
    expect(part.calls.ellipse ?? 0).toBeLessThan((all.calls.ellipse ?? 0) * 0.6);
  });

  test('zuschauer: kampfbildschirm jubelt bei harten treffern und niederschlägen', () => {
    const s = new FightScreen(quickSetup('boxing', 'judo', 3));
    expect(s.cheer).toBe(0);
    s.handleEvents([{ type: 'hit', side: 0, strength: 2 }]);
    expect(s.cheer).toBe(0);
    s.handleEvents([{ type: 'hit', side: 0, strength: 5 }]);
    expect(s.cheer).toBe(1);
    for (let i = 0; i < 10; i++) s.updateEffects();
    expect(s.cheer).toBeCloseTo(Math.pow(0.9, 10), 5);
    s.handleEvents([{ type: 'knockdown', side: 1 }]);
    expect(s.cheer).toBe(1);
  });
});

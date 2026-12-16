import { describe, expect, test } from 'vitest';
import { bodyWidths, drawFigure, torsoShape, type FigureLook } from '../src/render/figure';
import { NEUTRAL } from '../src/render/motion/figureState';
import { PAIRS, POSES, STANCES } from '../src/render/poses';
import { solvePose } from '../src/render/skeleton';
import { STYLES } from '../src/sim/styles';
import type { Outfit } from '../src/sim/types';
import { fakeCtx } from './fakecanvas';

const look = (o: Partial<Outfit> = {}): FigureLook => {
  const base = STYLES.boxing.outfit;
  return { outfit: { ...base, ...o }, colors: { topColor: base.topColor, bottomColor: base.bottomColor, accent: base.accent }, state: NEUTRAL };
};

describe('körperbau und kämpferin', () => {
  test('körperbau: ohne angabe exakt wie bisher', () => {
    expect(bodyWidths(40, 0)).toEqual(bodyWidths(40));
    expect(torsoShape({})).toEqual({ shoulder: 1, waist: 1, hip: 1, chest: 0, belly: 0 });
  });

  test('körperbau: leicht schmaler, schwer breiter mit bauch', () => {
    const l = bodyWidths(0, -0.7), m = bodyWidths(0, 0), h = bodyWidths(0, 1);
    for (const k of ['thigh', 'uArm', 'fArm', 'shin', 'torso'] as const) {
      expect(l[k], k).toBeLessThan(m[k]);
      expect(h[k], k).toBeGreaterThan(m[k]);
    }
    expect(torsoShape({ build: 1 }).waist).toBeGreaterThan(torsoShape({ build: -0.7 }).waist);
    expect(torsoShape({ build: 1 }).belly).toBeGreaterThan(0);
    expect(torsoShape({ build: -0.7 }).belly).toBe(0);
  });

  test('kämpferin: schultern schmaler, hüfte breiter, arme schmaler, brust angedeutet', () => {
    const f = torsoShape({ body: 'f' }), m = torsoShape({});
    expect(f.shoulder).toBeLessThan(m.shoulder);
    expect(f.waist).toBeLessThan(m.waist);
    expect(f.hip).toBeGreaterThan(m.hip);
    expect(f.chest).toBeGreaterThan(0);
    expect(bodyWidths(0, 0, 'f').uArm).toBeLessThan(bodyWidths(0, 0).uArm);
    expect(bodyWidths(0, 0, 'f').fArm).toBeLessThan(bodyWidths(0, 0).fArm);
  });

  test('kämpferin: anderes bild und ein pferdeschwanz (mehr wege)', () => {
    const j = solvePose(STANCES.boxing, 400, 500, 1);
    const a = fakeCtx();
    drawFigure(a.ctx, j, look());
    const b = fakeCtx();
    drawFigure(b.ctx, j, look({ body: 'f' }));
    expect(b.sum()).not.toBe(a.sum());
    expect(b.draws()).toBeGreaterThan(a.draws());
    // glatze: kein pferdeschwanz
    const c = fakeCtx();
    drawFigure(c.ctx, j, { ...look({ body: 'f' }), accessories: ['bald'] } as FigureLook);
    expect(c.draws()).toBeLessThan(b.draws());
  });

  test('kämpferin und klassen: alle posen ohne fehler', () => {
    const poses = [...Object.values(POSES), ...Object.values(STANCES), ...Object.values(PAIRS).flatMap((p) => [p.top, p.bottom])];
    for (const o of [{ body: 'f' as const }, { build: 1 }, { build: -0.7, body: 'f' as const }]) {
      for (const p of poses) {
        for (const mirror of [1, -1] as const) {
          const f = fakeCtx();
          drawFigure(f.ctx, solvePose(p, 400, 500, mirror), look(o));
          expect(Number.isFinite(f.sum())).toBe(true);
        }
      }
    }
  });
});

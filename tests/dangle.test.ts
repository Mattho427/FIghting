import { describe, expect, test } from 'vitest';
import { Animator } from '../src/render/animator';
import { drawFigure, type FigureLook } from '../src/render/figure';
import { DANGLE_MAX, Dangle } from '../src/render/motion/dangle';
import { NEUTRAL, type FigureState } from '../src/render/motion/figureState';
import { STANCES } from '../src/render/poses';
import { solvePose } from '../src/render/skeleton';
import { createMatch, stepMatch } from '../src/sim/match';
import { STYLES } from '../src/sim/styles';
import type { StyleId } from '../src/sim/types';
import { fakeCtx } from './fakecanvas';
import { IDLE, intent, place } from './helpers';

describe('pendel', () => {
  test('in ruhe bleibt es bei 0', () => {
    const d = new Dangle();
    for (let i = 0; i < 100; i++) d.step(0, 0);
    expect(d.angle).toBe(0);
  });

  test('ruck nach vorn: schwingt nach hinten und beruhigt sich', () => {
    const d = new Dangle();
    d.step(3, 0);
    let low = 0;
    for (let i = 0; i < 40; i++) {
      d.step(0, 0);
      low = Math.min(low, d.angle);
    }
    expect(low).toBeLessThan(-0.1);
    for (let i = 0; i < 300; i++) d.step(0, 0);
    expect(Math.abs(d.angle)).toBeLessThan(0.02);
  });

  test('begrenzt, auch bei wilden stößen', () => {
    const d = new Dangle();
    for (let i = 0; i < 30; i++) {
      d.step(i % 2 ? 60 : -60, 40);
      expect(Math.abs(d.angle)).toBeLessThanOrEqual(DANGLE_MAX);
      expect(Number.isFinite(d.angle)).toBe(true);
    }
  });
});

describe('nachschwingen im animator', () => {
  test('nach dem laufen schwingen haar und gürtel, danach beruhigen sie sich', () => {
    const m = createMatch('karate', 'boxing', 3);
    const an = new Animator();
    place(m, 400, 700);
    let most = { hair: 0, belt: 0 };
    for (let t = 0; t < 40; t++) {
      stepMatch(m, [t < 25 ? intent({ right: true }) : IDLE, IDLE]);
      const s = an.update(m).find((f) => f.side === 0)!.state!.swing;
      most = { hair: Math.max(most.hair, Math.abs(s.hair)), belt: Math.max(most.belt, Math.abs(s.belt)) };
    }
    expect(most.hair).toBeGreaterThan(0.05);
    expect(most.belt).toBeGreaterThan(0.05);
    let s = { hair: 1, belt: 1 };
    for (let t = 0; t < 400; t++) {
      stepMatch(m, [IDLE, IDLE]);
      s = an.update(m).find((f) => f.side === 0)!.state!.swing;
    }
    expect(Math.abs(s.hair)).toBeLessThan(0.05);
    expect(Math.abs(s.belt)).toBeLessThan(0.05);
  });
});

describe('zeichnen mit schwung', () => {
  const state = (swing: FigureState['swing']): FigureState => ({ ...NEUTRAL, tense: { ...NEUTRAL.tense }, kick: [0, 0], swing });
  const look = (id: StyleId, st: FigureState): FigureLook => {
    const o = STYLES[id].outfit;
    return { outfit: { ...o }, colors: { topColor: o.topColor, bottomColor: o.bottomColor, accent: o.accent }, accessories: ['ponytail'], state: st };
  };

  test('pferdeschwanz und gürtel liegen mit schwung anders, ohne fehler', () => {
    const j = solvePose(STANCES[STYLES.karate.stance], 400, 500, 1);
    const calm = fakeCtx();
    drawFigure(calm.ctx, j, look('karate', state({ hair: 0, belt: 0 })));
    const hair = fakeCtx();
    drawFigure(hair.ctx, j, look('karate', state({ hair: 0.8, belt: 0 })));
    const belt = fakeCtx();
    drawFigure(belt.ctx, j, look('karate', state({ hair: 0, belt: 0.8 })));
    expect(hair.sum()).not.toBe(calm.sum());
    expect(belt.sum()).not.toBe(calm.sum());
  });
});

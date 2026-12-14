import { describe, expect, test } from 'vitest';
import type { FigureLook } from '../src/render/figure';
import { Trails, drawTrails } from '../src/render/motion/trail';
import { STANCES } from '../src/render/poses';
import { solvePose, type Joints } from '../src/render/skeleton';
import { STYLES } from '../src/sim/styles';
import { fakeCtx } from './fakecanvas';

/** Grundhaltung, die vordere Hand um dx verschoben. */
function withHand(dx: number, shift = 0): Joints {
  const j = solvePose(STANCES.boxing, 600 + shift, 640, 1);
  return { ...j, handN: { x: j.handN.x + dx, y: j.handN.y } };
}

const look = (): FigureLook => {
  const o = STYLES.boxing.outfit;
  return { outfit: o, colors: { topColor: o.topColor, bottomColor: o.bottomColor, accent: o.accent } };
};

describe('bewegungsunschärfe', () => {
  test('spur: schnelle faust zieht eine spur', () => {
    const t = new Trails();
    for (let i = 0; i < 4; i++) t.push(0, withHand(i * 20));
    const pts = t.get(0, 'handN');
    expect(pts.length).toBe(3);
    expect(pts[2].x - pts[0].x).toBeCloseTo(40);
    expect(t.get(0, 'handF')).toEqual([]);
    expect(t.get(1, 'handN')).toEqual([]);
  });

  test('spur: langsame bewegung ohne spur', () => {
    const t = new Trails();
    for (let i = 0; i < 4; i++) t.push(0, withHand(i * 5));
    expect(t.get(0, 'handN')).toEqual([]);
  });

  test('spur: sprung löscht die spur', () => {
    const t = new Trails();
    for (let i = 0; i < 3; i++) t.push(0, withHand(i * 20));
    t.push(0, withHand(60, 300));
    expect(t.get(0, 'handN')).toEqual([]);
    t.reset();
    expect(t.get(0, 'handN')).toEqual([]);
  });

  test('spur: zeichnet durchscheinend in hautfarbe', () => {
    const t = new Trails();
    for (let i = 0; i < 4; i++) t.push(0, withHand(i * 20));
    const fills: string[] = [];
    const f = fakeCtx();
    const ctx = new Proxy(f.ctx, {
      get(target, k: string) {
        const v = (target as unknown as Record<string, unknown>)[k];
        if (k === 'fill') return () => { fills.push(String((target as unknown as Record<string, unknown>).fillStyle)); return (v as () => void)(); };
        return v;
      },
    });
    drawTrails(ctx, t, 0, look());
    expect(fills.length).toBe(1);
    expect(fills[0]).toMatch(/^rgba\(\d+, \d+, \d+, 0\.3\)$/);
    const quiet = fakeCtx();
    drawTrails(quiet.ctx, new Trails(), 0, look());
    expect(quiet.draws()).toBe(0);
  });
});

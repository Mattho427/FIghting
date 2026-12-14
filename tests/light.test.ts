import { describe, expect, test } from 'vitest';
import { FLOOR_Y, VIEW_H } from '../src/render/arena';
import { LAMPS, drawHaze, drawLampShadows, inCone, lampShadowAlpha, motes, shadowPoint } from '../src/render/light';
import { PAIRS, STANCES } from '../src/render/poses';
import { solvePose, type Joints, type Vec } from '../src/render/skeleton';
import { fakeCtx } from './fakecanvas';

const points = (j: Joints): Vec[] => [j.pelvis, j.neck, j.shoulder, j.head, j.elbowN, j.handN, j.elbowF, j.handF, j.kneeN, j.footN, j.toeN, j.kneeF, j.footF, j.toeF];

describe('lampenschatten', () => {
  test('schatten: gelenke landen auf der matte', () => {
    for (const pose of [STANCES.boxing, STANCES.karate, PAIRS.mount.bottom, PAIRS.mount.top]) {
      for (const x of [60, 640, 1220]) {
        for (const mirror of [1, -1] as const) {
          const j = solvePose(pose, x, FLOOR_Y, mirror);
          for (const lx of LAMPS) {
            for (const p of points(j)) {
              const s = shadowPoint(p, lx);
              expect(s.y).toBeGreaterThanOrEqual(FLOOR_Y);
              expect(s.y).toBeLessThanOrEqual(VIEW_H);
              expect(Math.abs(s.x - p.x)).toBeLessThanOrEqual(260);
            }
          }
        }
      }
    }
  });

  test('schatten: fällt von der lampe weg und wird mit der höhe länger', () => {
    const j = solvePose(STANCES.boxing, 640, FLOOR_Y, 1);
    for (const lx of LAMPS) {
      const away = Math.sign(j.pelvis.x - lx);
      const head = shadowPoint(j.head, lx);
      const foot = shadowPoint(j.footN, lx);
      expect((head.x - j.head.x) * away).toBeGreaterThan(20);
      expect(Math.abs(head.x - j.head.x)).toBeGreaterThan(Math.abs(foot.x - j.footN.x));
    }
  });

  test('schatten: blasser fern der lampe', () => {
    expect(lampShadowAlpha(380, 380)).toBeCloseTo(0.3);
    expect(lampShadowAlpha(1200, 380)).toBeLessThan(lampShadowAlpha(600, 380));
    expect(lampShadowAlpha(3000, 380)).toBe(0);
  });

  test('schatten: ein pfad je lampe', () => {
    const f = fakeCtx();
    drawLampShadows(f.ctx, solvePose(STANCES.boxing, 640, FLOOR_Y, 1));
    expect(f.calls.stroke).toBe(2);
    expect(f.calls.fill ?? 0).toBeLessThanOrEqual(2);
  });
});

describe('dunst und staub', () => {
  test('staub: gleiche zeit, gleiches bild', () => {
    expect(motes(500)).toEqual(motes(500));
  });

  test('staub: körner bewegen sich', () => {
    expect(motes(0)).not.toEqual(motes(60));
  });

  test('staub: nur im kegel sichtbar', () => {
    for (const t of [0, 333, 4000]) {
      const all = motes(t);
      expect(all.length).toBe(44);
      for (const m of all) if (m.a > 0) expect(Math.max(...LAMPS.map((lx) => inCone(m.x, m.y, lx)))).toBeGreaterThan(0);
      expect(all.filter((m) => m.a > 0).length).toBeGreaterThan(20);
    }
  });

  test('staub: zur mitte heller', () => {
    for (const lx of LAMPS) {
      expect(inCone(lx, 300, lx)).toBeCloseTo(1);
      expect(inCone(lx + 150, 300, lx)).toBeLessThan(inCone(lx + 40, 300, lx));
      expect(inCone(lx + 400, 300, lx)).toBe(0);
      expect(inCone(lx, 20, lx)).toBe(0);
    }
  });

  test('dunst: im kegel beschnitten, wenige aufrufe', () => {
    const f = fakeCtx();
    drawHaze(f.ctx, 1234);
    expect(f.calls.clip).toBe(1);
    expect(f.draws()).toBeLessThanOrEqual(12);
  });
});

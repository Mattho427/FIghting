import { describe, expect, test } from 'vitest';
import { FLOOR_Y, VIEW_H } from '../src/render/arena';
import { Flashes, LAMPS, drawHaze, drawLampShadows, hazeSwaths, inCone, lampShadowAlpha, motes, shadowPoint } from '../src/render/light';
import { PAIRS, STANCES } from '../src/render/poses';
import { solvePose, type Joints, type Vec } from '../src/render/skeleton';
import type { MatchEvent } from '../src/sim/types';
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

  test('dunst: ohne beschnitt (kostet zeit), wenige aufrufe', () => {
    const f = fakeCtx();
    drawHaze(f.ctx, 1234);
    expect(f.calls.clip ?? 0).toBe(0);
    expect(f.draws()).toBeLessThanOrEqual(12);
  });

  test('dunst: schwaden bleiben in ihrem kegel', () => {
    for (let t = 0; t < 8000; t += 37) {
      const sw = hazeSwaths(t);
      expect(sw).toHaveLength(2 * LAMPS.length);
      for (const w of sw) {
        expect(inCone(w.cx - w.rx, w.cy, w.lx)).toBeGreaterThan(0);
        expect(inCone(w.cx + w.rx, w.cy, w.lx)).toBeGreaterThan(0);
        expect(w.ry).toBeLessThan(w.rx);
        expect(w.a).toBeGreaterThanOrEqual(0.05);
        expect(w.a).toBeLessThanOrEqual(0.09);
      }
    }
    // sie treiben
    expect(Math.abs(hazeSwaths(0)[0].cx - hazeSwaths(300)[0].cx)).toBeGreaterThan(5);
  });

  test('dunst: zwei flache schwaden je lampe (fläche kostet zeit)', () => {
    const f = fakeCtx();
    drawHaze(f.ctx, 1234);
    expect(f.calls.createRadialGradient).toBe(2 * LAMPS.length);
    expect(f.calls.scale).toBe(2 * LAMPS.length);
  });
});

/** Fester Zufall für die Blitze. */
function seq(): () => number {
  let v = 0.123;
  return () => (v = (v * 9301 + 0.4927) % 1);
}

const hit = (strength: number): MatchEvent => ({ type: 'hit', side: 0, x: 600, strength });

function run(f: Flashes, ticks: number, dt = 1): void {
  for (let i = 0; i < ticks; i++) f.step(dt);
}

describe('blitzlichter', () => {
  test('blitze: harter treffer blitzt, leichter nicht', () => {
    const hard = new Flashes(seq());
    hard.trigger([hit(4)], 1);
    run(hard, 12);
    expect(hard.spawned).toBeGreaterThanOrEqual(1);
    const light = new Flashes(seq());
    light.trigger([hit(2)], 1);
    run(light, 12);
    expect(light.spawned).toBe(0);
  });

  test('blitze: k.o. gibt ein gewitter', () => {
    const f = new Flashes(seq());
    f.trigger([{ type: 'ko', side: 0 }], 1);
    run(f, 61);
    expect(f.spawned).toBeGreaterThanOrEqual(10);
  });

  test('blitze: leere halle blitzt nicht, halbe halle weniger', () => {
    const empty = new Flashes(seq());
    empty.trigger([{ type: 'ko', side: 0 }, hit(8)], 0);
    run(empty, 61);
    expect(empty.spawned).toBe(0);
    const half = new Flashes(seq());
    half.trigger([{ type: 'ko', side: 0 }], 0.5);
    run(half, 61);
    expect(half.spawned).toBe(6);
  });

  test('blitze: nur in der menge', () => {
    const f = new Flashes(seq());
    f.trigger([{ type: 'ko', side: 0 }, { type: 'knockdown', side: 1 }], 1);
    for (let i = 0; i < 61; i++) {
      f.step();
      for (const b of f.all()) {
        expect(b.x).toBeGreaterThanOrEqual(60);
        expect(b.x).toBeLessThanOrEqual(1220);
        expect(b.y).toBeGreaterThanOrEqual(410);
        expect(b.y).toBeLessThanOrEqual(530);
      }
    }
  });

  test('blitze: verglühen, in der zeitlupe langsamer', () => {
    const f = new Flashes(() => 0);
    f.trigger([hit(5)], 1);
    f.step();
    expect(f.live).toBe(1);
    run(f, 9);
    expect(f.live).toBe(0);
    const slow = new Flashes(() => 0);
    slow.trigger([hit(5)], 1);
    slow.step(1 / 3);
    run(slow, 9, 1 / 3);
    expect(slow.live).toBe(1);
  });

  test('blitze: in der zeitlupe kommt das gewitter trotzdem in einer sekunde', () => {
    const f = new Flashes(seq());
    f.trigger([{ type: 'ko', side: 0 }], 1);
    for (let i = 0; i < 61; i++) f.step(1 / 3, 1);
    expect(f.spawned).toBe(12);
    expect(f.live).toBeGreaterThanOrEqual(3);
  });

  test('blitze: hellen die halle auf, höchstens 0.18', () => {
    const f = new Flashes(() => 0);
    expect(f.glow).toBe(0);
    f.trigger([{ type: 'ko', side: 0 }], 1);
    f.step();
    expect(f.glow).toBeGreaterThan(0);
    expect(f.glow).toBeLessThanOrEqual(0.18);
    const g = fakeCtx();
    f.draw(g.ctx);
    f.drawGlow(g.ctx);
    expect(g.draws()).toBeGreaterThan(0);
  });
});

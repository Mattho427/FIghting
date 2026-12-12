import { describe, expect, test } from 'vitest';
import { drawArena } from '../src/render/arena';
import { Ropes } from '../src/render/ropes';
import { ARENA_LEFT, ARENA_RIGHT } from '../src/sim/constants';
import { fakeCtx } from './fakecanvas';

/** Zeichen-Attrappe, die bei jedem stroke/fill Deckkraft und Linienbreite festhält. */
function recorder() {
  const seen: { op: string; alpha: number; width: number }[] = [];
  const state = { globalAlpha: 1, lineWidth: 1 };
  const ctx = new Proxy(state as unknown as CanvasRenderingContext2D, {
    get(t, key: string) {
      if (key in t) return (t as unknown as Record<string, unknown>)[key];
      return (..._a: unknown[]) => {
        if (key === 'stroke' || key === 'fill') seen.push({ op: key, alpha: state.globalAlpha, width: state.lineWidth });
        if (key === 'createLinearGradient' || key === 'createRadialGradient') return { addColorStop: () => {} };
        return undefined;
      };
    },
    set(t, key: string, v) {
      (t as unknown as Record<string, unknown>)[key] = v;
      return true;
    },
  });
  return { ctx, seen };
}

describe('ring', () => {
  test('seile: kämpfer an der linken grenze beult links aus, rechts nicht', () => {
    const r = new Ropes();
    for (let i = 0; i < 60; i++) r.update([ARENA_LEFT, 700], [false, false]);
    expect(r.bulge[0]).toBeGreaterThan(10);
    expect(Math.abs(r.bulge[1])).toBeLessThan(0.01);
    const s = new Ropes();
    for (let i = 0; i < 60; i++) s.update([500, ARENA_RIGHT], [false, false]);
    expect(s.bulge[1]).toBeGreaterThan(10);
    expect(Math.abs(s.bulge[0])).toBeLessThan(0.01);
  });

  test('seile: schwingen nach dem loslassen gedämpft aus', () => {
    const r = new Ropes();
    for (let i = 0; i < 60; i++) r.update([ARENA_LEFT, 700], [false, false]);
    const peaks: number[] = [];
    let prev = r.bulge[0];
    let dir = 0;
    let settled = -1;
    for (let i = 0; i < 120; i++) {
      r.update([500, 700], [false, false]);
      const b = r.bulge[0];
      const d = Math.sign(b - prev);
      if (dir !== 0 && d !== 0 && d !== dir) peaks.push(Math.abs(prev));
      if (d !== 0) dir = d;
      prev = b;
      if (settled < 0 && Math.abs(b) < 0.5 && i > 5) settled = i;
    }
    expect(settled).toBeGreaterThan(-1);
    expect(Math.abs(r.bulge[0])).toBeLessThan(0.5);
    for (let i = 1; i < peaks.length; i++) expect(peaks[i]).toBeLessThan(peaks[i - 1]);
  });

  test('seile: beule bleibt begrenzt', () => {
    const r = new Ropes();
    let max = 0;
    for (let i = 0; i < 600; i++) {
      const down = i % 60 < 30 && i < 600;
      r.update([ARENA_LEFT, ARENA_RIGHT], [down, down]);
      max = Math.max(max, Math.abs(r.bulge[0]), Math.abs(r.bulge[1]));
    }
    expect(max).toBeLessThanOrEqual(30);
  });

  test('seile: vorne durchscheinend und schmal', () => {
    const r = new Ropes();
    const { ctx, seen } = recorder();
    r.drawFront(ctx);
    expect(seen.length).toBeGreaterThan(0);
    for (const s of seen) {
      expect(s.alpha).toBeLessThanOrEqual(0.55);
      expect(s.width).toBeLessThanOrEqual(2);
    }
  });

  test('seile: hinten werden pfosten und seile gezeichnet', () => {
    const r = new Ropes();
    const f = fakeCtx();
    r.drawBack(f.ctx);
    expect(f.draws()).toBeGreaterThan(6);
  });

  test('matte: gleiche kulisse, gleiches bild', () => {
    const a = fakeCtx();
    const b = fakeCtx();
    drawArena(a.ctx, 100, 0.3, 1);
    drawArena(b.ctx, 100, 0.3, 1);
    expect(a.sum()).toBe(b.sum());
    // 4× an der Wand (Graffiti), dazu das Logo auf der Matte
    expect(a.texts.filter((t) => t === 'UNDERGROUND').length).toBeGreaterThan(4);
  });
});

import { describe, expect, test } from 'vitest';
import { fakeCtx } from './fakecanvas';
import { drawArena } from '../src/render/arena';
import { RAIN, drawVenueBack, drawVenueFront } from '../src/render/venues';
import { Referee, refereeTarget } from '../src/render/referee';
import { createMatch } from '../src/sim/match';
import { VENUE_ORDER, arenaLeft, arenaRight } from '../src/sim/venue';

/** Zeichnet und merkt sich jede gesetzte Strichfarbe. */
function strokeLog() {
  const f = fakeCtx();
  const strokes: unknown[] = [];
  const ctx = new Proxy(f.ctx, {
    set(t, k: string, v) {
      if (k === 'strokeStyle') strokes.push(v);
      (t as unknown as Record<string, unknown>)[k] = v;
      return true;
    },
  });
  return { ctx, strokes, f };
}

describe('bild je ort', () => {
  test('der ring zeichnet genau wie vorher', () => {
    const a = fakeCtx();
    drawArena(a.ctx, 120, 0.4, 0.8, { view: [100, 1180], cheer: 0.2 });
    const b = fakeCtx();
    drawArena(b.ctx, 120, 0.4, 0.8, { view: [100, 1180], cheer: 0.2, venue: 'ring' });
    expect(b.sum()).toBe(a.sum());
    expect(b.draws()).toBe(a.draws());
  });

  test('jeder andere ort zeichnet ohne fehler und anders als der ring', () => {
    const ring = fakeCtx();
    drawArena(ring.ctx, 50, 0.3, 1, { venue: 'ring' });
    for (const id of VENUE_ORDER.filter((v) => v !== 'ring')) {
      const c = fakeCtx();
      drawArena(c.ctx, 50, 0.3, 1, { venue: id });
      expect(c.draws()).toBeGreaterThan(0);
      expect(c.sum()).not.toBe(ring.sum());
      const edge = fakeCtx();
      drawVenueBack(edge.ctx, id, 50);
      drawVenueFront(edge.ctx, id, 50);
      expect(edge.draws()).toBeGreaterThan(0);
    }
  });

  test('regen nur auf dem dach, und er fällt', () => {
    for (const id of VENUE_ORDER) {
      const r = strokeLog();
      drawVenueFront(r.ctx, id, 10);
      expect(r.strokes.includes(RAIN)).toBe(id === 'roof');
    }
    const a = fakeCtx();
    drawVenueFront(a.ctx, 'roof', 10);
    const b = fakeCtx();
    drawVenueFront(b.ctx, 'roof', 11);
    expect(a.sum()).not.toBe(b.sum());
  });

  test('der ringrichter bleibt in den grenzen des ortes', () => {
    const m = createMatch('boxing', 'judo', 1, { venue: 'ship' });
    m.phase = 'roundBreak';
    const since = { lastBreak: -9999, getUp: -9999, overTicks: 0 };
    expect(refereeTarget(m, since).x).toBeGreaterThanOrEqual(arenaLeft(m));
    m.phase = 'distance';
    m.fighters[0].x = arenaLeft(m) + 2;
    m.fighters[1].x = arenaLeft(m) + 60;
    m.knockdown = { downed: 1, ticks: 10 } as typeof m.knockdown;
    const ref = new Referee();
    for (let i = 0; i < 200; i++) {
      ref.update(m);
      expect(ref.x).toBeGreaterThanOrEqual(arenaLeft(m));
      expect(ref.x).toBeLessThanOrEqual(arenaRight(m));
    }
  });
});

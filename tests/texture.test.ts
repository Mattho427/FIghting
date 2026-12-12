import { afterEach, expect, test } from 'vitest';
import { drawArena } from '../src/render/arena';
import { drawFitnessHall } from '../src/render/fitnessScene';
import { drawGymScene } from '../src/render/gyms';
import { drawHomeScene } from '../src/render/homeScene';
import { bricks, cachedLayer, clearLayers, concrete, matFloor, planks, woodFloor } from '../src/render/texture';
import { STYLE_ORDER } from '../src/sim/styles';
import { fakeCtx } from './fakecanvas';

afterEach(() => {
  delete (globalThis as { document?: unknown }).document;
  clearLayers();
});

test('cachedLayer ohne document zeichnet direkt', () => {
  const f = fakeCtx();
  const painted: unknown[] = [];
  for (let i = 0; i < 2; i++) cachedLayer(f.ctx, 'probe', 0, 0, 100, 50, (c) => { painted.push(c); c.fillRect(0, 0, 100, 50); });
  expect(painted).toHaveLength(2);
  expect(painted.every((c) => c === f.ctx)).toBe(true);
  expect(f.calls.fillRect).toBe(2);
  expect(f.calls.drawImage ?? 0).toBe(0);
});

test('cachedLayer mit document malt nur einmal und zeigt dann das bild', () => {
  const layer = fakeCtx();
  const made: { width: number; height: number }[] = [];
  (globalThis as { document?: unknown }).document = {
    createElement: () => { const c = { width: 0, height: 0, getContext: () => layer.ctx }; made.push(c); return c; },
  };
  const f = fakeCtx();
  let paints = 0;
  for (let i = 0; i < 3; i++) cachedLayer(f.ctx, 'probe', 10, 20, 100, 50, (c) => { paints++; c.fillRect(10, 20, 100, 50); });
  expect(paints).toBe(1);
  expect(made).toHaveLength(1);
  expect(made[0].width).toBeGreaterThanOrEqual(100);
  expect(f.calls.drawImage).toBe(3);
  expect(layer.calls.fillRect).toBe(1);
});

test('bricks/wood/mat/concrete: gleiche saat → gleiche zeichenaufrufe', () => {
  const kinds: ((ctx: CanvasRenderingContext2D, seed: number) => void)[] = [
    (c, s) => bricks(c, 0, 0, 400, 200, { seed: s, base: '#7a3b2e' }),
    (c, s) => planks(c, 0, 0, 400, 200, { seed: s, base: '#8d6e63' }),
    (c, s) => planks(c, 0, 0, 200, 400, { seed: s, base: '#8d6e63', vertical: true }),
    (c, s) => woodFloor(c, 560, 720, 1280, { seed: s, base: '#a0764a' }),
    (c, s) => matFloor(c, 560, 720, 1280, { seed: s, base: '#1e3a5f' }),
    (c, s) => concrete(c, 0, 0, 400, 200, { seed: s, base: '#555' }),
  ];
  for (const [i, draw] of kinds.entries()) {
    const a = fakeCtx(), b = fakeCtx(), c = fakeCtx();
    draw(a.ctx, 7);
    draw(b.ctx, 7);
    draw(c.ctx, 8);
    expect(a.sum(), `art ${i}`).toBe(b.sum());
    expect(a.draws(), `art ${i}`).toBe(b.draws());
    expect(a.draws(), `art ${i}`).toBeGreaterThan(20);
    expect(c.sum(), `art ${i}`).not.toBe(a.sum());
  }
});

test('arena und alle gyms zeichnen ohne fehler', () => {
  const scenes: [string, (ctx: CanvasRenderingContext2D, t: number) => void][] = [
    ['arena', (c, t) => drawArena(c, t, 0.4, 1)],
    ...STYLE_ORDER.map((g) => [g, (c: CanvasRenderingContext2D, t: number) => drawGymScene(c, g, t)] as [string, (ctx: CanvasRenderingContext2D, t: number) => void]),
    ['zuhause', (c, t) => drawHomeScene(c, t)],
    ['morgen', (c, t) => drawHomeScene(c, t, true)],
    ['studio', (c) => drawFitnessHall(c)],
  ];
  for (const [name, draw] of scenes) {
    const a = fakeCtx(), b = fakeCtx();
    draw(a.ctx, 500);
    draw(b.ctx, 500);
    expect(a.draws(), name).toBeGreaterThan(300);
    expect(a.sum(), `${name}: gleiche zeit, gleiches bild`).toBe(b.sum());
  }
});

test('cachedLayer hält höchstens 6 ebenen und höchstens doppelte auflösung', () => {
  const made: { width: number; height: number }[] = [];
  (globalThis as { document?: unknown }).document = {
    createElement: () => { const c = { width: 0, height: 0, getContext: () => fakeCtx().ctx }; made.push(c); return c; },
  };
  const f = fakeCtx();
  const big = new Proxy(f.ctx, { get: (t, k: string) => (k === 'getTransform' ? () => ({ a: 3, b: 0 }) : (t as unknown as Record<string, unknown>)[k]) });
  cachedLayer(big, 'scharf', 0, 0, 100, 50, () => {});
  expect(made[0].width).toBe(200);
  let paints = 0;
  for (let i = 0; i < 8; i++) cachedLayer(f.ctx, `e${i}`, 0, 0, 10, 10, () => paints++);
  cachedLayer(f.ctx, 'e7', 0, 0, 10, 10, () => paints++);
  expect(paints).toBe(8);
  cachedLayer(f.ctx, 'e0', 0, 0, 10, 10, () => paints++);
  expect(paints).toBe(9);
});

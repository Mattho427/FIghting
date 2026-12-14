import { expect, test } from 'vitest';
import { lightStops, litFill } from '../src/render/body';
import { luminance } from '../src/render/color';

/** Kontext, der Verläufe mitschreibt: Start-/Endpunkt und Stopps. */
function gradCtx() {
  const grads: { x0: number; y0: number; x1: number; y1: number; stops: [number, string][] }[] = [];
  const ctx = {
    createLinearGradient(x0: number, y0: number, x1: number, y1: number) {
      const g = { x0, y0, x1, y1, stops: [] as [number, string][] };
      grads.push(g);
      return { addColorStop: (o: number, c: string) => g.stops.push([o, c]) };
    },
  } as unknown as CanvasRenderingContext2D;
  return { ctx, grads };
}

test('licht: kante oben hell, kernschatten dunkel, unten etwas rücklicht', () => {
  const base = '#b07850';
  const s = lightStops(base);
  expect(s.map((x) => x[0])).toEqual([0, 0.12, 0.42, 0.82, 1]);
  const L = s.map((x) => luminance(x[1]));
  const b = luminance(base);
  expect(L[0]).toBeGreaterThan(L[1]);
  expect(L[1]).toBeGreaterThan(b);
  expect(L[3]).toBeLessThan(L[4]);
  expect(L[4]).toBeLessThan(b);
});

test('licht: litFill setzt genau diese stopps', () => {
  const { ctx, grads } = gradCtx();
  litFill(ctx, { x: 0, y: 0 }, { x: 0, y: 1 }, 10, '#b07850');
  expect(grads[0].stops).toEqual(lightStops('#b07850'));
});

test('licht: die helle kante liegt oben, egal wie die normale zeigt', () => {
  for (const n of [{ x: 0, y: 1 }, { x: 0, y: -1 }, { x: 0.6, y: 0.8 }, { x: -0.6, y: -0.8 }]) {
    const { ctx, grads } = gradCtx();
    litFill(ctx, { x: 100, y: 100 }, n, 10, '#b07850');
    expect(grads[0].y0).toBeLessThan(grads[0].y1);
  }
});

test('licht: rumpf und kopf nutzen dieselben lichtstopps', async () => {
  const { drawFigure } = await import('../src/render/figure');
  const { STYLES } = await import('../src/sim/styles');
  const { STANCES } = await import('../src/render/poses');
  const { solvePose } = await import('../src/render/skeleton');
  const o = { ...STYLES.boxing.outfit, top: 'tee' as const, bottom: 'shorts' as const, skin: '#a06848' };
  const { ctx: g, grads } = gradCtx();
  const ctx = new Proxy(g, { get: (t, k: string) => (k in t ? (t as unknown as Record<string, unknown>)[k] : () => {}), set: () => true });
  drawFigure(ctx, solvePose(STANCES.boxing, 400, 600, 1), { outfit: o, colors: { topColor: '#3060c0', bottomColor: '#202020', accent: '#e0c040' } });
  const has = (stops: [number, string][]) => grads.some((x) => JSON.stringify(x.stops) === JSON.stringify(stops));
  expect(has(lightStops('#3060c0'))).toBe(true);
  // nahe Hautglieder (Oberarm, Unterarm, Faust, Oberschenkel, Schienbein, Fuß, Hals) = 7, dazu der Kopf
  expect(grads.filter((x) => JSON.stringify(x.stops) === JSON.stringify(lightStops('#a06848'))).length).toBe(8);
});

test('licht: weicher schatten unter dem kinn am hals', async () => {
  const { drawFigure, CHIN_SHADOW } = await import('../src/render/figure');
  const { STYLES } = await import('../src/sim/styles');
  const { STANCES } = await import('../src/render/poses');
  const { solvePose } = await import('../src/render/skeleton');
  const { NEUTRAL } = await import('../src/render/motion/figureState');
  const fills: string[] = [];
  let style = '';
  const ctx = new Proxy({} as CanvasRenderingContext2D, {
    get: (_t, k: string) => (k === 'createLinearGradient' ? () => ({ addColorStop: () => {} }) : k === 'fill' ? () => fills.push(style) : () => {}),
    set: (_t, k: string, v) => { if (k === 'fillStyle' && typeof v === 'string') style = v; return true; },
  });
  const o = STYLES.boxing.outfit;
  drawFigure(ctx, solvePose(STANCES.boxing, 400, 600, 1), { outfit: o, colors: { topColor: o.topColor, bottomColor: o.bottomColor, accent: o.accent }, state: NEUTRAL });
  expect(fills).toContain(CHIN_SHADOW);
});

import { expect, test } from 'vitest';
import { definition, drawFigure, fightLook, flushed, type FigureLook } from '../src/render/figure';
import { NEUTRAL, type FigureState } from '../src/render/motion/figureState';
import { STANCES } from '../src/render/poses';
import { solvePose } from '../src/render/skeleton';
import { STYLES } from '../src/sim/styles';
import { fakeCtx } from './fakecanvas';

const full = { stamina: 100, health: 100 };

test('schweiß sammelt sich über die runden', () => {
  expect(fightLook(full, 1).sweat).toBe(0);
  expect(fightLook(full).sweat).toBe(0);
  expect(fightLook(full, 3).sweat).toBeCloseTo(0.36, 6);
  expect(fightLook(full, 9).sweat).toBeCloseTo(0.6, 6);
  // müde nässer als die grundnässe
  expect(fightLook({ stamina: 20, health: 100 }, 2).sweat).toBeCloseTo(0.8, 6);
});

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

test('haut rötet sich', () => {
  expect(flushed('#a06848', 0)).toBe('#a06848');
  const [r0, g0] = rgb('#a06848');
  const [r1, g1] = rgb(flushed('#a06848', 1));
  expect(r1 / g1).toBeGreaterThan(r0 / g0);
});

test('muskeldefinition wächst mit muskeln und anspannung', () => {
  expect(definition(0, 1)).toBe(0);
  expect(definition(50, 0)).toBeGreaterThan(definition(20, 0));
  expect(definition(50, 1)).toBeGreaterThan(definition(50, 0));
  expect(definition(100, 1)).toBe(1);
});

const o = STYLES.muaythai.outfit;
const st = (p: Partial<FigureState>): FigureState => ({ ...NEUTRAL, tense: { ...NEUTRAL.tense }, ...p });
const look = (extra: Partial<FigureLook> = {}, muscle = 0): FigureLook => ({
  outfit: { ...o, muscle }, colors: { topColor: o.topColor, bottomColor: o.bottomColor, accent: o.accent }, ...extra,
});

function fills(l: FigureLook): string[] {
  const out: string[] = [];
  let style = '';
  const ctx = new Proxy({} as CanvasRenderingContext2D, {
    get: (_t, k: string) => (k === 'createLinearGradient' ? () => ({ addColorStop: (_o: number, c: string) => out.push(c) }) : k === 'fill' ? () => out.push(style) : () => {}),
    set: (_t, k: string, v) => { if (k === 'fillStyle' && typeof v === 'string') style = v; return true; },
  });
  drawFigure(ctx, solvePose(STANCES.muaythai, 400, 600, 1), l);
  return out;
}

test('anstrengung rötet die haut im kampf, ohne zustand bleibt sie gleich', () => {
  const plain = fills(look());
  expect(fills(look({ sweat: 1 }))).toContain(o.skin.toLowerCase());
  expect(plain).toContain(o.skin.toLowerCase());
  const red = fills(look({ state: st({ effort: 1 }), sweat: 1 }));
  expect(red).not.toContain(o.skin.toLowerCase());
  expect(red).toContain(flushed(o.skin.toLowerCase(), 0.85));
});

test('kräftige kämpfer zeigen muskeltrennungen, nur im kampf', () => {
  const strokes = (l: FigureLook) => {
    const f = fakeCtx();
    drawFigure(f.ctx, solvePose(STANCES.muaythai, 400, 600, 1), l);
    return f.calls.stroke ?? 0;
  };
  expect(strokes(look({ state: st({}) }, 100))).toBeGreaterThan(strokes(look({ state: st({}) }, 0)));
  expect(strokes(look({}, 100))).toBe(strokes(look({}, 0)));
  // ader am unterarm bei anspannung
  const t = st({ tense: { armN: 1, armF: 0, legN: 0, legF: 0 } });
  expect(strokes(look({ state: t }, 100))).toBe(strokes(look({ state: st({}) }, 100)) + 1);
  expect(strokes(look({ state: t }, 30))).toBe(strokes(look({ state: st({}) }, 30)));
});

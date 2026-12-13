import { expect, test } from 'vitest';
import { frame } from '../src/render/body';
import { drawFigure, fightLook, type FigureLook } from '../src/render/figure';
import { STANCES } from '../src/render/poses';
import { solvePose } from '../src/render/skeleton';
import { STYLES } from '../src/sim/styles';
import { fakeCtx } from './fakecanvas';

/** Zeichnet und protokolliert: jede Ellipse mit der Füllfarbe, mit der sie danach gefüllt wird. */
function record(draw: (ctx: CanvasRenderingContext2D) => void) {
  const f = fakeCtx();
  const fills: string[] = [];
  const ovals: { x: number; y: number; fill: string }[] = [];
  let last: { x: number; y: number } | null = null;
  let style = '';
  const ctx = new Proxy(f.ctx, {
    get(t, k: string) {
      const v = (t as unknown as Record<string, unknown>)[k];
      if (k === 'ellipse') return (x: number, y: number, ...rest: number[]) => { last = { x, y }; return (v as (...a: number[]) => void)(x, y, ...rest); };
      if (k === 'fill') return () => { fills.push(style); if (last) ovals.push({ ...last, fill: style }); last = null; return (v as () => void)(); };
      if (k === 'beginPath') return () => { last = null; return (v as () => void)(); };
      return v;
    },
    set(t, k: string, val) {
      if (k === 'fillStyle' && typeof val === 'string') style = val;
      (t as unknown as Record<string, unknown>)[k] = val;
      return true;
    },
  });
  draw(ctx);
  return { f, fills, ovals };
}

const o = STYLES.muaythai.outfit;
const look = (extra: Partial<FigureLook> = {}): FigureLook => ({
  outfit: { ...o }, colors: { topColor: o.topColor, bottomColor: o.bottomColor, accent: o.accent }, ...extra,
});

test('frame: normale steht senkrecht, länge stimmt', () => {
  const r = frame({ x: 0, y: 0 }, { x: 3, y: 4 });
  expect(r.len).toBe(5);
  expect(r.d.x * r.n.x + r.d.y * r.n.y).toBeCloseTo(0, 10);
  expect(Math.hypot(r.n.x, r.n.y)).toBeCloseTo(1, 10);
});

test('gesicht: auge (weiß und iris), braue und mund werden gezeichnet', () => {
  const j = solvePose(STANCES.muaythai, 400, 600, 1);
  const { fills } = record((ctx) => drawFigure(ctx, j, look()));
  expect(fills).toContain('#f3efe8');
  expect(fills).toContain('#2a1c14');
});

test('aufblitzen färbt den körper heller', () => {
  const j = solvePose(STANCES.muaythai, 400, 600, 1);
  const a = record((ctx) => drawFigure(ctx, j, look()));
  const b = record((ctx) => drawFigure(ctx, j, look({ flash: 1 })));
  expect(b.fills).not.toEqual(a.fills);
});

test('gespiegelt: gesicht zeigt in blickrichtung', () => {
  for (const mirror of [1, -1] as const) {
    const j = solvePose(STANCES.boxing, 400, 600, mirror);
    const { ovals } = record((ctx) => drawFigure(ctx, j, look()));
    const iris = ovals.find((q) => q.fill === '#2a1c14')!;
    expect(Math.sign(iris.x - j.head.x), `mirror ${mirror}`).toBe(mirror);
  }
});

test('glatze: keine haare, aber gesicht', () => {
  const j = solvePose(STANCES.boxing, 400, 600, 1);
  const hair = '#123456';
  const withHair = record((ctx) => drawFigure(ctx, j, look({ outfit: { ...o, hair } })));
  const bald = record((ctx) => drawFigure(ctx, j, look({ outfit: { ...o, hair }, accessories: ['bald'] })));
  expect(withHair.fills).toContain(hair);
  expect(bald.fills).not.toContain(hair);
  expect(bald.fills).toContain('#f3efe8');
});

test('schweiß: weniger ausdauer → glanzlichter', () => {
  const j = solvePose(STANCES.muaythai, 400, 600, 1);
  const dry = record((ctx) => drawFigure(ctx, j, look({ sweat: 0 })));
  const wet = record((ctx) => drawFigure(ctx, j, look({ sweat: 1 })));
  expect(wet.f.draws()).toBeGreaterThan(dry.f.draws());
});

test('blaue flecken: bruise > 0 zeichnet rötung im gesicht', () => {
  const j = solvePose(STANCES.muaythai, 400, 600, 1);
  const fresh = record((ctx) => drawFigure(ctx, j, look({ bruise: 0 })));
  const hurt = record((ctx) => drawFigure(ctx, j, look({ bruise: 1 })));
  const red = (s: string) => s.startsWith('rgba(160,30,40');
  expect(fresh.fills.some(red)).toBe(false);
  const marks = hurt.ovals.filter((q) => red(q.fill));
  expect(marks.length).toBeGreaterThan(0);
  for (const q of marks) expect(Math.hypot(q.x - j.head.x, q.y - j.head.y)).toBeLessThan(16);
});

test('fightlook: sweat = 1 − ausdauer/100, bruise = max(schwellung/100, (100 − gesundheit)/200)', () => {
  expect(fightLook({ stamina: 100, health: 100 })).toEqual({ sweat: 0, bruise: 0, cut: 0, legRed: 0 });
  const r = fightLook({ stamina: 25, health: 40 });
  expect(r.sweat).toBeCloseTo(0.75);
  expect(r.bruise).toBeCloseTo(0.3);
  expect(fightLook({ stamina: 25, health: 40, swell: 70 }).bruise).toBeCloseTo(0.7);
  expect(fightLook({ stamina: -20, health: 150 })).toEqual({ sweat: 1, bruise: 0, cut: 0, legRed: 0 });
});

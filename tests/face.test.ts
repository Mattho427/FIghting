import { describe, expect, test } from 'vitest';
import { faceShape } from '../src/render/face';
import { drawFigure, type FigureLook } from '../src/render/figure';
import { NEUTRAL, type FigureState } from '../src/render/motion/figureState';
import { STANCES } from '../src/render/poses';
import { BONES, solvePose } from '../src/render/skeleton';
import { STYLES } from '../src/sim/styles';
import type { StyleId } from '../src/sim/types';
import { fakeCtx } from './fakecanvas';

const state = (extra: Partial<FigureState>): FigureState => ({ ...NEUTRAL, tense: { ...NEUTRAL.tense }, kick: [0, 0], ...extra });

const look = (id: StyleId, extra: Partial<FigureLook> = {}): FigureLook => {
  const o = STYLES[id].outfit;
  return { outfit: { ...o, wraps: false }, colors: { topColor: o.topColor, bottomColor: o.bottomColor, accent: o.accent }, ...extra };
};

/** Zeichnet und merkt sich jede Ellipse samt der Farbe, mit der sie gefüllt wird. */
function record(draw: (ctx: CanvasRenderingContext2D) => void) {
  const f = fakeCtx();
  const ovals: { x: number; y: number; fill: string }[] = [];
  let last: { x: number; y: number } | null = null;
  let style = '';
  const ctx = new Proxy(f.ctx, {
    get(t, k: string) {
      const v = (t as unknown as Record<string, unknown>)[k];
      if (k === 'ellipse') return (x: number, y: number, ...rest: number[]) => { last = { x, y }; return (v as (...a: number[]) => void)(x, y, ...rest); };
      if (k === 'fill') return () => { if (last) ovals.push({ ...last, fill: style }); last = null; return (v as () => void)(); };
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
  return { f, ovals };
}

describe('gesicht', () => {
  test('gesicht: neutral wie bisher', () => {
    const s = faceShape(NEUTRAL);
    expect(s.lid).toBe(0);
    expect(s.closed).toBe(false);
    expect(s.mouth).toBe(0);
    expect(s.teeth).toBe(false);
    expect(s.browIn).toBe(0);
    expect(s.browOut).toBe(0);
  });

  test('gesicht: anstrengung kneift die augen, senkt die brauen, beißt zu', () => {
    const s = faceShape(state({ effort: 1 }));
    expect(s.lid).toBeCloseTo(0.35, 6);
    expect(s.browIn).toBeLessThan(0);
    expect(s.teeth).toBe(true);
    expect(s.mouth).toBe(0);
  });

  test('gesicht: schmerz schließt die augen fast und öffnet den mund', () => {
    const s = faceShape(state({ pain: 1 }));
    expect(s.lid).toBeCloseTo(0.9, 6);
    expect(s.closed).toBe(true);
    expect(s.mouth).toBeCloseTo(0.8, 6);
    expect(s.browIn).toBeGreaterThan(0);
    expect(s.teeth).toBe(false);
  });

  test('gesicht: benommen halb zu, müde mit offenem mund', () => {
    expect(faceShape(state({ daze: 1 })).lid).toBeCloseTo(0.6, 6);
    expect(faceShape(state({ daze: 1 })).closed).toBe(false);
    expect(faceShape(state({ tired: 1 })).mouth).toBeCloseTo(0.7, 6);
  });

  test('gesicht: k.o. augen zu, mund offen', () => {
    const s = faceShape(state({ ko: true, daze: 1 }));
    expect(s.closed).toBe(true);
    expect(s.mouth).toBeGreaterThanOrEqual(0.5);
  });

  test('figur: ohne zustand gleiche zeichenaufrufe wie vorher', () => {
    const count = (id: StyleId, extra: Partial<FigureLook> = {}) => {
      const f = fakeCtx();
      drawFigure(f.ctx, solvePose(STANCES[STYLES[id].stance], 400, 500, 1), look(id, extra));
      return f.draws();
    };
    // Stand vor Etappe 14
    expect(count('wrestling')).toBe(81);
    expect(count('muaythai')).toBe(83);
    // ein neutraler Zustand ohne Mundschutz zeichnet genauso viel, dazu seit Etappe 25 der Kinnschatten
    expect(count('wrestling', { state: state({}) })).toBe(82);
  });

  test('figur: mundschutz in der akzentfarbe, wenn der mund offen ist', () => {
    const j = solvePose(STANCES.boxing, 400, 500, 1);
    const open = record((ctx) => drawFigure(ctx, j, look('boxing', { state: state({ pain: 1 }), mouthguard: '#123456' })));
    expect(open.ovals.some((o) => o.fill === '#123456')).toBe(true);
    const shut = record((ctx) => drawFigure(ctx, j, look('boxing', { state: state({}), mouthguard: '#123456' })));
    expect(shut.ovals.some((o) => o.fill === '#123456')).toBe(false);
    const clenched = record((ctx) => drawFigure(ctx, j, look('boxing', { state: state({ effort: 1 }), mouthguard: '#123456' })));
    expect(clenched.ovals.some((o) => o.fill === '#123456')).toBe(true);
  });

  test('figur: blick nach links – gesicht bleibt am kopf', () => {
    for (const mirror of [1, -1] as const) {
      const j = solvePose(STANCES.boxing, 400, 500, mirror);
      const r = record((ctx) => drawFigure(ctx, j, look('boxing', { state: state({ pain: 1 }), mouthguard: '#123456' })));
      const guard = r.ovals.filter((o) => o.fill === '#123456' || o.fill === '#3a1414');
      expect(guard.length).toBeGreaterThan(0);
      for (const o of guard) expect(Math.hypot(o.x - j.head.x, o.y - j.head.y)).toBeLessThan(BONES.headR + 6);
      // der Mund liegt vorn im Gesicht (in Blickrichtung)
      for (const o of guard) expect((o.x - j.head.x) * mirror).toBeGreaterThan(0);
    }
  });
});

import { describe, expect, test } from 'vitest';
import { drawFigure, fightLook, tensed, type FigureLook } from '../src/render/figure';
import { NEUTRAL, type FigureState } from '../src/render/motion/figureState';
import { STANCES } from '../src/render/poses';
import { solvePose, type Joints } from '../src/render/skeleton';
import { STYLES } from '../src/sim/styles';
import type { StyleId } from '../src/sim/types';
import { fakeCtx } from './fakecanvas';

const state = (extra: Partial<FigureState>): FigureState => ({ ...NEUTRAL, tense: { ...NEUTRAL.tense }, kick: [0, 0], ...extra });

const look = (id: StyleId, extra: Partial<FigureLook> = {}): FigureLook => {
  const o = STYLES[id].outfit;
  return { outfit: { ...o, wraps: false }, colors: { topColor: o.topColor, bottomColor: o.bottomColor, accent: o.accent }, ...extra };
};

/** Zeichnet und merkt sich Füllfarben und alle Kontrollpunkte von quadraticCurveTo. */
function record(j: Joints, l: FigureLook) {
  const f = fakeCtx();
  const fills: string[] = [];
  const curves: { cx: number; cy: number }[] = [];
  let style = '';
  const ctx = new Proxy(f.ctx, {
    get(t, k: string) {
      const v = (t as unknown as Record<string, unknown>)[k];
      if (k === 'fill') return () => { fills.push(style); return (v as () => void)(); };
      if (k === 'quadraticCurveTo') return (cx: number, cy: number, x: number, y: number) => { curves.push({ cx, cy }); return (v as (...a: number[]) => void)(cx, cy, x, y); };
      return v;
    },
    set(t, k: string, val) {
      if (k === 'fillStyle' && typeof val === 'string') style = val;
      (t as unknown as Record<string, unknown>)[k] = val;
      return true;
    },
  });
  drawFigure(ctx, j, l);
  return { fills, curves };
}

const RED = 'rgba(200,40,45,';

describe('körper reagiert', () => {
  test('körper: angespannter arm ist dicker', () => {
    const s = { w0: 10, wm: 12, w1: 8, mid: 0.4, bulge: 2 };
    const t = tensed(s, 1);
    expect(t.wm).toBeGreaterThanOrEqual(12 * 1.07);
    expect(t.bulge!).toBeCloseTo(3.2, 6);
    expect(tensed(s, 0)).toEqual(s);
    // und im Bild: der angespannte Arm verändert die Zeichnung, ohne Zustand nicht
    const j = solvePose(STANCES.muaythai, 400, 500, 1);
    const a = fakeCtx();
    drawFigure(a.ctx, j, look('muaythai', { state: state({}) }));
    const b = fakeCtx();
    drawFigure(b.ctx, j, look('muaythai', { state: state({ tense: { armN: 1, armF: 0, legN: 0, legF: 0 } }) }));
    expect(b.sum()).not.toBe(a.sum());
  });

  test('körper: körpertreffer zieht den bauch ein', () => {
    for (const mirror of [1, -1] as const) {
      const j = solvePose(STANCES.muaythai, 400, 500, mirror);
      const len = j.pelvis.y - j.neck.y;
      const front = (dent: number) => {
        const { curves } = record(j, look('muaythai', { state: state({ dent }) }));
        // Bauch: vorderster Kontrollpunkt im unteren Rumpf
        const belly = curves.filter((c) => c.cy < j.pelvis.y - 0.15 * len && c.cy > j.pelvis.y - 0.45 * len);
        return Math.max(...belly.map((c) => (c.cx - j.pelvis.x) * mirror));
      };
      expect(front(1)).toBeLessThanOrEqual(front(0) - 4);
    }
  });

  test('körper: beinschaden rötet den oberschenkel auf nackter haut', () => {
    const j = solvePose(STANCES.muaythai, 400, 500, 1);
    expect(fightLook({ stamina: 100, health: 100, leg: 80 }).legRed).toBeCloseTo(0.8, 6);
    const shorts = record(j, look('muaythai', { state: state({}), legRed: 0.8 }));
    expect(shorts.fills.some((f) => f.startsWith(RED))).toBe(true);
    const flare = record(j, look('muaythai', { state: state({ legFlare: 1 }) }));
    expect(flare.fills.some((f) => f.startsWith(RED))).toBe(true);
    const pants = record(solvePose(STANCES.karate, 400, 500, 1), look('karate', { state: state({}), legRed: 0.8 }));
    expect(pants.fills.some((f) => f.startsWith(RED))).toBe(false);
    const calm = record(j, look('muaythai', { state: state({}) }));
    expect(calm.fills.some((f) => f.startsWith(RED))).toBe(false);
  });

  test('körper: block-rötung an den unterarmen', () => {
    const j = solvePose(STANCES.muaythai, 400, 500, 1);
    const red = record(j, look('muaythai', { state: state({ arms: 1 }) }));
    expect(red.fills.filter((f) => f.startsWith(RED)).length).toBeGreaterThanOrEqual(2);
  });

  test('gesicht: kopftreffer lässt die rötung aufleuchten', () => {
    const j = solvePose(STANCES.muaythai, 400, 500, 1);
    const calm = record(j, look('muaythai', { state: state({}) }));
    const flare = record(j, look('muaythai', { state: state({ faceFlare: 1 }) }));
    expect(flare.fills.length).toBeGreaterThan(calm.fills.length);
  });
});

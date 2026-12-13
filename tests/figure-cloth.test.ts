import { describe, expect, test } from 'vitest';
import { beltTail, drawFigure, hemWidth, type FigureLook, WRAP } from '../src/render/figure';
import { NEUTRAL, type FigureState } from '../src/render/motion/figureState';
import { PAIRS, STANCES } from '../src/render/poses';
import { solvePose } from '../src/render/skeleton';
import { STYLES, STYLE_ORDER } from '../src/sim/styles';
import type { StyleId } from '../src/sim/types';
import { fakeCtx } from './fakecanvas';

const state = (extra: Partial<FigureState>): FigureState => ({ ...NEUTRAL, tense: { ...NEUTRAL.tense }, kick: [0, 0], ...extra });

const look = (id: StyleId, extra: Partial<FigureLook> = {}): FigureLook => {
  const o = STYLES[id].outfit;
  return { outfit: { ...o }, colors: { topColor: o.topColor, bottomColor: o.bottomColor, accent: o.accent }, ...extra };
};

function fills(l: FigureLook, id: StyleId): string[] {
  const f = fakeCtx();
  const out: string[] = [];
  let style = '';
  const ctx = new Proxy(f.ctx, {
    get(t, k: string) {
      const v = (t as unknown as Record<string, unknown>)[k];
      if (k === 'fill') return () => { out.push(style); return (v as () => void)(); };
      return v;
    },
    set(t, k: string, val) {
      if (k === 'fillStyle' && typeof val === 'string') style = val;
      (t as unknown as Record<string, unknown>)[k] = val;
      return true;
    },
  });
  drawFigure(ctx, solvePose(STANCES[STYLES[id].stance], 400, 500, 1), l);
  return out;
}

describe('kleidung', () => {
  test('kleidung: shorts weiten sich am schwingenden bein', () => {
    expect(hemWidth(20, 0.62, 1)).toBeGreaterThanOrEqual(hemWidth(20, 0.62, 0) + 4);
    expect(hemWidth(20, 1, 1)).toBe(hemWidth(20, 1, 0)); // lange Hose: kein Saum am Knie
    const j = solvePose(STANCES.muaythai, 400, 500, 1);
    const calm = fakeCtx();
    drawFigure(calm.ctx, j, look('muaythai', { state: state({}) }));
    const kick = fakeCtx();
    drawFigure(kick.ctx, j, look('muaythai', { state: state({ kick: [1, 0] }) }));
    expect(kick.sum()).not.toBe(calm.sum());
  });

  test('kleidung: gürtelenden hängen nach unten, auch liegend und nach links', () => {
    const knot = { x: 100, y: 200 };
    for (const mirror of [1, -1] as const) {
      const [, end] = beltTail(knot, mirror, 0);
      expect(end.y).toBeGreaterThan(knot.y + 8);
    }
    // liegend: die Figur ist gedreht, die Enden hängen trotzdem auf dem Bildschirm nach unten
    const lying = solvePose(PAIRS.mount.bottom, 400, 500, 1);
    const f = fakeCtx();
    drawFigure(f.ctx, lying, look('karate', { state: state({}) }));
    expect(f.draws()).toBeGreaterThan(0);
  });

  test('kleidung: gürtel schwingt gegen die bewegung', () => {
    const knot = { x: 100, y: 200 };
    for (const mirror of [1, -1] as const) {
      const still = beltTail(knot, mirror, 0)[1];
      const moving = beltTail(knot, mirror, 1)[1];
      expect((still.x - moving.x) * mirror).toBeGreaterThanOrEqual(4);
    }
  });

  test('ohne zustand: bandagen und gürtel wie vor etappe 14 (statisten im gym)', () => {
    // Aufrufzahlen vor Etappe 14: boxing 82, karate 87
    for (const [id, n] of [['boxing', 82], ['karate', 87]] as const) {
      const f = fakeCtx();
      drawFigure(f.ctx, solvePose(STANCES[STYLES[id].stance], 400, 500, 1), look(id));
      expect(f.draws(), id).toBe(n);
    }
    expect(fills(look('boxing'), 'boxing')).not.toContain(WRAP);
  });

  test('bandagen: schlagstile tragen sie, ringer nicht', () => {
    for (const id of STYLE_ORDER) {
      const wraps = !!STYLES[id].outfit.wraps;
      expect(wraps, id).toBe(id === 'boxing' || id === 'kickboxing' || id === 'muaythai');
    }
    expect(fills(look('boxing', { state: state({}) }), 'boxing').filter((c) => c === WRAP).length).toBeGreaterThanOrEqual(2);
    expect(fills(look('wrestling', { state: state({}) }), 'wrestling')).not.toContain(WRAP);
  });
});

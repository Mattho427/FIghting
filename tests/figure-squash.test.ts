import { expect, test } from 'vitest';
import { Animator, type RenderFigure } from '../src/render/animator';
import { drawFigure, type FigureLook } from '../src/render/figure';
import { NEUTRAL, squashAt, type FigureState } from '../src/render/motion/figureState';
import { STANCES } from '../src/render/poses';
import { solvePose } from '../src/render/skeleton';
import { createMatch } from '../src/sim/match';
import { startStrike } from '../src/sim/standup';
import { STYLES } from '../src/sim/styles';
import type { Match, MatchEvent, Side } from '../src/sim/types';

test('stauchung: gedämpfte schwingung, nach 40 ticks ruhig', () => {
  expect(squashAt(1, 0)).toBe(1);
  const vals = Array.from({ length: 40 }, (_, t) => squashAt(1, t));
  expect(vals.some((v) => v < 0)).toBe(true);
  expect(Math.abs(squashAt(1, 20))).toBeLessThan(0.1);
  expect(squashAt(1, 40)).toBe(0);
  expect(squashAt(0.5, 0)).toBe(0.5);
});

const st = (figs: RenderFigure[], side: Side): FigureState => figs.find((f) => f.side === side)!.state!;

function setup() {
  const m = createMatch('muaythai', 'boxing', 1);
  m.fighters[0].x = 560;
  m.fighters[1].x = 720;
  const a = new Animator();
  for (let i = 0; i < 3; i++) { m.events = []; a.update(m); m.tick++; }
  return { m, a };
}

function hit(m: Match, key: 'j' | 'l', strength: number): MatchEvent[] {
  startStrike(m.fighters[1], m.fighters[1].style.moves[key]!);
  return [{ type: 'hit', side: 1, x: m.fighters[0].x, strength }];
}

test('stauchung: harter kopftreffer staucht im selben tick, körpertreffer nicht', () => {
  const { m, a } = setup();
  m.events = hit(m, 'j', 8);
  const figs = a.update(m);
  expect(st(figs, 0).squash).toBeGreaterThan(0.5);
  expect(st(figs, 1).squash).toBe(0);
  // gleicher tick noch einmal (pause): keine zweite anregung, kein weiterlaufen
  const again = a.update(m);
  expect(st(again, 0).squash).toBe(st(figs, 0).squash);
  // nach 40 ticks wieder ruhig
  let last = again;
  for (let i = 0; i < 41; i++) { m.tick++; m.events = []; last = a.update(m); }
  expect(st(last, 0).squash).toBe(0);
});

test('stauchung: körpertreffer staucht den kopf nicht', () => {
  const { m, a } = setup();
  const body = Object.entries(m.fighters[1].style.moves).find(([, mv]) => mv && mv.height === 'mid');
  expect(body).toBeDefined();
  startStrike(m.fighters[1], body![1]!);
  m.events = [{ type: 'hit', side: 1, x: m.fighters[0].x, strength: 8 }];
  expect(st(a.update(m), 0).squash).toBe(0);
});

test('stauchung: der kopf wird entlang der blickrichtung gestaucht, auch gespiegelt', () => {
  const o = STYLES.boxing.outfit;
  for (const mirror of [1, -1] as const) {
    const calls: number[][] = [];
    const ctx = new Proxy({} as CanvasRenderingContext2D, {
      get: (_t, k: string) => (k === 'createLinearGradient' ? () => ({ addColorStop: () => {} }) : k === 'transform' ? (...a: number[]) => calls.push(a) : () => {}),
      set: () => true,
    });
    const look = (squash: number): FigureLook => ({ outfit: o, colors: { topColor: o.topColor, bottomColor: o.bottomColor, accent: o.accent }, state: { ...NEUTRAL, squash } });
    const j = solvePose(STANCES.boxing, 400, 600, mirror);
    drawFigure(ctx, j, look(0));
    expect(calls.length).toBe(0);
    drawFigure(ctx, j, look(1));
    expect(calls.length).toBe(1);
    // Kopf steht etwa aufrecht: waagerecht (Blickrichtung) gestaucht, senkrecht gestreckt
    const [A, , , D, e, f] = calls[0];
    expect(A).toBeLessThan(0.95);
    expect(D).toBeGreaterThan(1.0);
    // der Kopfmittelpunkt bleibt stehen
    expect(A * j.head.x + calls[0][2] * j.head.y + e).toBeCloseTo(j.head.x, 6);
    expect(calls[0][1] * j.head.x + D * j.head.y + f).toBeCloseTo(j.head.y, 6);
  }
});

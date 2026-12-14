import { expect, test } from 'vitest';
import { drawFigure, GORE, type FigureLook } from '../src/render/figure';
import { FigureStates, NEUTRAL, type FigureState, type ShownFigure } from '../src/render/motion/figureState';
import { STANCES } from '../src/render/poses';
import { solvePose, type SegmentId } from '../src/render/skeleton';
import { createMatch } from '../src/sim/match';
import { startStrike } from '../src/sim/standup';
import { STYLES } from '../src/sim/styles';
import type { Match, MoveDef } from '../src/sim/types';

function setup() {
  const m = createMatch('muaythai', 'boxing', 1);
  const fs = new FigureStates();
  const shown = (): ShownFigure[] => [0, 1].map((side) => ({ side: side as 0 | 1, pose: STANCES.muaythai, ax: 500 + side * 160, mirror: side === 0 ? 1 : -1 }));
  return { m, fs, shown };
}

const find = (m: Match, side: 0 | 1, ok: (mv: MoveDef) => boolean): MoveDef => Object.values(m.fighters[side].style.moves).find((mv) => mv && ok(mv))!;

/** Seite 0 trifft Seite 1 mit `mv`, das Glied `limb` schlägt. */
function strike(fs: FigureStates, m: Match, shown: () => ShownFigure[], mv: MoveDef, limb: SegmentId, strength: number): [FigureState, FigureState] {
  startStrike(m.fighters[0], mv);
  m.tick++;
  m.events = [{ type: 'hit', side: 0, x: m.fighters[1].x, strength }];
  return fs.update(m, shown(), [limb, null]);
}

test('blut: kopftreffer auf einen blutenden gegner färbt die faust', () => {
  const { m, fs, shown } = setup();
  m.fighters[1].cut = 40;
  const jab = find(m, 0, (mv) => mv.kind === 'punch' && mv.height === 'high');
  const s = strike(fs, m, shown, jab, 'fArmN', 2);
  expect(s[0].gore.handN).toBeCloseTo(0.5, 2);
  expect(s[0].gore.handF).toBe(0);
  expect(s[1].gore.handN).toBe(0);
});

test('blut: ohne cut und schwach bleibt die faust sauber, harter treffer blutet', () => {
  const { m, fs, shown } = setup();
  const jab = find(m, 0, (mv) => mv.kind === 'punch' && mv.height === 'high');
  expect(strike(fs, m, shown, jab, 'fArmF', 2)[0].gore.handF).toBe(0);
  expect(strike(fs, m, shown, jab, 'fArmF', 6)[0].gore.handF).toBeGreaterThan(0.4);
});

test('blut: hoher tritt färbt den fuß, neuer kampf ist sauber', () => {
  const { m, fs, shown } = setup();
  m.fighters[1].cut = 60;
  const kick = find(m, 0, (mv) => mv.kind === 'kick' && mv.height === 'high');
  expect(strike(fs, m, shown, kick, 'shinF', 3)[0].gore.footF).toBeGreaterThan(0.4);
  const m2 = createMatch('muaythai', 'boxing', 2);
  expect(fs.update(m2, shown(), [null, null])[0].gore.footF).toBe(0);
});

test('blut: körpertreffer färbt nichts', () => {
  const { m, fs, shown } = setup();
  m.fighters[1].cut = 60;
  const body = find(m, 0, (mv) => mv.height === 'mid');
  const s = strike(fs, m, shown, body, 'fArmN', 6)[0].gore;
  expect(s.handN + s.handF + s.footN + s.footF).toBe(0);
});

test('blut: wird an faust und fuß gezeichnet', () => {
  const o = STYLES.muaythai.outfit;
  const fills = (gore: FigureState['gore']) => {
    const out: string[] = [];
    let style = '';
    const ctx = new Proxy({} as CanvasRenderingContext2D, {
      get: (_t, k: string) => (k === 'createLinearGradient' ? () => ({ addColorStop: () => {} }) : k === 'fill' ? () => out.push(style) : () => {}),
      set: (_t, k: string, v) => { if (k === 'fillStyle') style = typeof v === 'string' ? v : ''; return true; },
    });
    const look: FigureLook = { outfit: o, colors: { topColor: o.topColor, bottomColor: o.bottomColor, accent: o.accent }, state: { ...NEUTRAL, gore } };
    drawFigure(ctx, solvePose(STANCES.muaythai, 400, 600, 1), look);
    return out.filter((f) => f.startsWith(GORE));
  };
  expect(fills({ handN: 0, handF: 0, footN: 0, footF: 0 }).length).toBe(0);
  expect(fills({ handN: 1, handF: 0, footN: 0, footF: 0 }).length).toBe(1);
  expect(fills({ handN: 1, handF: 1, footN: 1, footF: 1 }).length).toBe(4);
});

test('blut: kleiner fleck auf den knöcheln, keine kappe über der faust', () => {
  const o = STYLES.muaythai.outfit;
  const sizes: number[] = [];
  let last: number[] = [];
  let style = '';
  const ctx = new Proxy({} as CanvasRenderingContext2D, {
    get: (_t, k: string) => (k === 'createLinearGradient' ? () => ({ addColorStop: () => {} }) : k === 'ellipse' ? (_x: number, _y: number, rx: number, ry: number) => { last = [rx, ry]; } : k === 'fill' ? () => { if (style.startsWith(GORE)) sizes.push(...last); } : () => {}),
    set: (_t, k: string, v) => { if (k === 'fillStyle') style = typeof v === 'string' ? v : ''; return true; },
  });
  const look: FigureLook = { outfit: o, colors: { topColor: o.topColor, bottomColor: o.bottomColor, accent: o.accent }, state: { ...NEUTRAL, gore: { handN: 1, handF: 1, footN: 1, footF: 1 } } };
  drawFigure(ctx, solvePose(STANCES.muaythai, 400, 600, 1), look);
  expect(sizes.length).toBe(8);
  expect(Math.max(...sizes)).toBeLessThanOrEqual(4.5);
});

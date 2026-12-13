import { describe, expect, test } from 'vitest';
import { Animator, type RenderFigure } from '../src/render/animator';
import { NEUTRAL, type FigureState } from '../src/render/motion/figureState';
import { createMatch } from '../src/sim/match';
import { startStrike } from '../src/sim/standup';
import type { Match, MatchEvent, MoveDef, Side } from '../src/sim/types';

const st = (figs: RenderFigure[], side: Side): FigureState => figs.find((f) => f.side === side)!.state!;

function fight(): { m: Match; a: Animator } {
  const m = createMatch('muaythai', 'boxing', 1);
  m.fighters[0].x = 560;
  m.fighters[1].x = 720;
  return { m, a: new Animator() };
}

/** Animator-Schritte ohne Simulation; Ereignisse nur im ersten Schritt. */
function frames(a: Animator, m: Match, n: number, events: MatchEvent[] = []): RenderFigure[] {
  let figs: RenderFigure[] = [];
  for (let i = 0; i < n; i++) {
    m.events = i === 0 ? events : [];
    figs = a.update(m);
    m.tick++;
  }
  return figs;
}

const move = (m: Match, side: Side, key: 'j' | 'k' | 'l'): MoveDef => m.fighters[side].style.moves[key]!;

/** Gegner 1 schlägt mit `move` und trifft Seite 0 in diesem Tick. */
function hitBy(m: Match, mv: MoveDef, strength = 30, type: 'hit' | 'block' = 'hit'): MatchEvent[] {
  startStrike(m.fighters[1], mv);
  return [{ type, side: 1, x: m.fighters[0].x, strength }];
}

describe('bild-zustand der kämpfer', () => {
  test('zustand: eigener schlag spannt das schlagende glied an und strengt an', () => {
    const { m, a } = fight();
    frames(a, m, 5);
    const jab = move(m, 0, 'j');
    startStrike(m.fighters[0], jab);
    const act = m.fighters[0].action;
    let figs: RenderFigure[] = [];
    for (let i = 0; i < 12; i++) {
      if (act.kind === 'strike') act.frame = Math.min(act.frame + 1, act.startup + 1);
      figs = frames(a, m, 1);
    }
    const s = st(figs, 0);
    expect(s.effort).toBeGreaterThan(0.9);
    const vals = [s.tense.armN, s.tense.armF, s.tense.legN, s.tense.legF].sort((x, y) => y - x);
    expect(vals[0]).toBeGreaterThan(0.9);
    expect(vals[1]).toBeLessThan(0.2);
  });

  test('zustand: treffer gibt schmerz, zwei treffer bleiben bei höchstens 1', () => {
    const { m, a } = fight();
    frames(a, m, 2);
    let figs = frames(a, m, 1, hitBy(m, move(m, 1, 'j')));
    expect(st(figs, 0).pain).toBeGreaterThan(0.9);
    figs = frames(a, m, 1, hitBy(m, move(m, 1, 'j')));
    expect(st(figs, 0).pain).toBeLessThanOrEqual(1);
    m.fighters[1].action = { kind: 'idle' };
    figs = frames(a, m, 40);
    expect(st(figs, 0).pain).toBeLessThan(0.2);
  });

  test('zustand: körpertreffer drückt den bauch ein, beintreffer das bein', () => {
    const { m, a } = fight();
    const body = Object.values(m.fighters[1].style.moves).find((mv) => mv && mv.height === 'mid')!;
    let figs = frames(a, m, 1, hitBy(m, body));
    expect(st(figs, 0).dent).toBe(1);
    m.fighters[1].action = { kind: 'idle' };
    figs = frames(a, m, 10);
    expect(st(figs, 0).dent).toBe(0);
    const { m: m2, a: a2 } = fight();
    m2.fighters[1] = createMatch('boxing', 'muaythai', 1).fighters[1];
    const low = Object.values(m2.fighters[1].style.moves).find((mv) => mv && mv.height === 'low')!;
    figs = frames(a2, m2, 1, hitBy(m2, low));
    expect(st(figs, 0).legDent).toBe(1);
    expect(st(figs, 0).legFlare).toBeGreaterThan(0.9);
  });

  test('zustand: block rötet die unterarme', () => {
    const { m, a } = fight();
    let figs: RenderFigure[] = [];
    for (let i = 0; i < 3; i++) figs = frames(a, m, 1, hitBy(m, move(m, 1, 'j'), 10, 'block'));
    expect(st(figs, 0).arms).toBeCloseTo(0.18, 2);
    expect(st(figs, 0).pain).toBe(0);
  });

  test('zustand: k.o. – augen zu, keine anspannung', () => {
    const { m, a } = fight();
    startStrike(m.fighters[0], move(m, 0, 'j'));
    frames(a, m, 6);
    m.phase = 'over';
    m.result = { winner: 1, method: 'KO', round: 1 } as Match['result'];
    const s = st(frames(a, m, 3), 0);
    expect(s.ko).toBe(true);
    expect(s.daze).toBe(1);
    expect(Math.max(s.tense.armN, s.tense.armF, s.tense.legN, s.tense.legF)).toBe(0);
  });

  test('zustand: müdigkeit ab halber ausdauer', () => {
    const { m, a } = fight();
    m.fighters[0].stamina = 25;
    m.fighters[1].stamina = 60;
    const figs = frames(a, m, 1);
    expect(st(figs, 0).tired).toBeCloseTo(0.5, 6);
    expect(st(figs, 1).tired).toBe(0);
  });

  test('zustand: neuer kampf startet neutral', () => {
    const { m, a } = fight();
    frames(a, m, 1, hitBy(m, move(m, 1, 'j')));
    frames(a, m, 1, hitBy(m, move(m, 1, 'j'), 10, 'block'));
    const fresh = createMatch('muaythai', 'boxing', 2);
    fresh.fighters[0].x = 560;
    fresh.fighters[1].x = 720;
    const s = st(frames(a, fresh, 1), 0);
    expect({ ...s, tired: 0, daze: 0, sway: 0, kick: [0, 0] }).toEqual({ ...NEUTRAL, tired: 0, daze: 0, sway: 0, kick: [0, 0] });
  });

  test('zustand: vorwärtsbewegung schwingt die kleidung', () => {
    const { m, a } = fight();
    frames(a, m, 3);
    let figs: RenderFigure[] = [];
    for (let i = 0; i < 20; i++) {
      m.fighters[0].x += 3 * m.fighters[0].facing;
      figs = frames(a, m, 1);
    }
    expect(st(figs, 0).sway).toBeGreaterThan(0.5);
  });
  test('zustand: ereignisse zählen nur einmal je tick (pause, nach kampfende)', () => {
    const { m, a } = fight();
    frames(a, m, 3);
    m.events = hitBy(m, move(m, 1, 'j'), 30, 'block');
    // die Simulation steht (Pause): dieselben Ereignisse liegen bei jedem Aufruf noch da
    let figs: RenderFigure[] = [];
    for (let i = 0; i < 20; i++) figs = a.update(m);
    expect(st(figs, 0).arms).toBeLessThan(0.07);
    // nach einem Treffer im letzten Tick klingt der Schmerz trotzdem ab
    m.tick++;
    m.events = hitBy(m, move(m, 1, 'j'), 30);
    for (let i = 0; i < 40; i++) figs = a.update(m);
    expect(st(figs, 0).pain).toBeLessThan(0.5);
    expect(st(figs, 0).faceFlare).toBeLessThan(0.5);
  });
});

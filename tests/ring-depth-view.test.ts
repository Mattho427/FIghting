import { describe, expect, test } from 'vitest';
import { FLOOR_Y } from '../src/render/arena';
import { Camera, cameraTarget } from '../src/render/camera';
import { REFEREE_Z, byDepth, depthOf } from '../src/render/depth';
import { blendFigures } from '../src/render/motion/blend';
import type { RenderFigure } from '../src/render/animator';
import { STANCES } from '../src/render/poses';
import { RING_DEPTH } from '../src/sim/depth';
import { createMatch } from '../src/sim/match';
import { replayView, type ReplayFrame } from '../src/ui/replay';
import { FightScreen, quickSetup } from '../src/ui/screens';
import { fakeCtx } from './fakecanvas';
import { FakeKeys, step } from './uikeys';

const fig = (side: 0 | 1, z: number, part: RenderFigure['part'] = 'all', ax = 600): RenderFigure => ({
  side, pose: STANCES.boxing, ax, ay: FLOOR_Y, mirror: side === 0 ? 1 : -1, part, flash: 0, turn: 1, z,
});

describe('raumtiefe: bild', () => {
  test('tiefe: hinten höher und kleiner, vorn tiefer und größer', () => {
    expect(depthOf(0)).toEqual({ dy: 0, s: 1 });
    const back = depthOf(RING_DEPTH);
    expect(back.dy).toBe(-44);
    expect(back.s).toBeCloseTo(1 - 44 * 0.0022);
    const front = depthOf(-RING_DEPTH);
    expect(front.dy).toBe(44);
    expect(front.s).toBeGreaterThan(1);
    expect(REFEREE_Z).toBe(RING_DEPTH + 6);
  });

  test('reihenfolge: hinten zuerst, gleiche tiefe bleibt in der reihenfolge', () => {
    const a = fig(0, -20);
    const b = fig(1, 30);
    expect(byDepth([a, b])).toEqual([b, a]);
    // Clinch: mehrere Teile je Seite auf gleicher Tiefe – Reihenfolge bleibt
    const parts = [fig(0, 5, 'back'), fig(1, 5, 'back'), fig(0, 5, 'front'), fig(1, 5, 'front')];
    expect(byDepth(parts)).toEqual(parts);
  });

  test('renderfigur trägt die tiefe und wird gemischt', () => {
    const mixed = blendFigures([fig(0, 0)], [fig(0, 20)], 0.25);
    expect(mixed[0].z).toBeCloseTo(5);
  });

  test('kamera folgt der tiefe', () => {
    const m = createMatch('boxing', 'boxing', 1);
    const flat = cameraTarget(m);
    for (const f of m.fighters) f.z = 40;
    const deep = cameraTarget(m);
    expect(deep.cy).toBeLessThan(flat.cy);
  });

  test('kamera hält die füße des vorderen kämpfers im bild', () => {
    const m = createMatch('boxing', 'boxing', 1);
    const flat = cameraTarget(m);
    m.fighters[0].z = -40;
    m.fighters[1].z = 40;
    // der vordere steht tiefer: die Kamera geht mit ihm nach unten
    // (höchstens bis zum unteren Rand der Kulisse)
    expect(cameraTarget(m).cy).toBeGreaterThan(flat.cy);
  });

  test('kamera gleitet bei tiefensprüngen (clinch) weich nach', () => {
    const m = createMatch('boxing', 'boxing', 1);
    const cam = new Camera();
    cam.update(m, 0);
    const before = cam.view.cy;
    for (const f of m.fighters) f.z = -40;
    cam.update(m, 1);
    expect(Math.abs(cam.view.cy - before)).toBeLessThanOrEqual(4.01);
  });

  test('wiederholung zielt auf den versetzten kopf', () => {
    const frame = (z: number): ReplayFrame => ({ figs: [fig(0, z), fig(1, z, 'all', 660)], looks: [{} as never, {} as never], impacts: [] });
    expect(replayView(frame(40), 0, 1).cy).toBeLessThan(replayView(frame(0), 0, 1).cy);
  });

  test('kampfbild: hinterer kämpfer zuerst, ringrichter ganz hinten', () => {
    const k = new FakeKeys();
    const s = new FightScreen({ ...quickSetup('boxing', 'judo', 4), mode: 'quick' });
    step(s, k, 112);
    // die gezeigte Tiefe gleitet mit 4 px je Schritt nach
    for (let i = 0; i < 12; i++) {
      s.match.fighters[0].z = -40;
      s.match.fighters[1].z = 40;
      s.tick(k.input);
      s.captureFigures();
    }
    const f = fakeCtx();
    const scales: number[] = [];
    (f.ctx as unknown as { scale: (a: number, b: number) => void }).scale = (a: number) => scales.push(+a.toFixed(4));
    s.draw(f.ctx);
    const back = +depthOf(40).s.toFixed(4);
    const front = +depthOf(-40).s.toFixed(4);
    const ref = +depthOf(REFEREE_Z).s.toFixed(4);
    // die letzten Tiefen-Skalierungen sind die Figuren: erst hinten, dann vorn
    // die Simulation kann die Tiefe einen Hauch verschieben: auf 0.005 genau vergleichen
    const near = (v: number) => (x: number) => Math.abs(x - v) < 0.005;
    const lastIdx = (v: number) => scales.map(near(v)).lastIndexOf(true);
    const lastBack = lastIdx(back);
    const lastFront = lastIdx(front);
    expect(lastBack).toBeGreaterThan(-1);
    expect(lastFront).toBeGreaterThan(lastBack);
    expect(scales.indexOf(ref)).toBeGreaterThan(-1);
    expect(scales.indexOf(ref)).toBeLessThan(lastBack);
  });
});

describe('raumtiefe: einblendungen', () => {
  const popups = (s: FightScreen) => (s as unknown as { popups: { text: string; y: number }[] }).popups;

  test('einblendung seitschritt und flanke, über dem kopf des versetzten verteidigers', () => {
    const s = new FightScreen({ ...quickSetup('boxing', 'judo', 4), mode: 'quick' });
    s.match.fighters[1].z = 40;
    s.handleEvents([{ type: 'whiff', side: 0, x: s.match.fighters[1].x, text: 'SEITSCHRITT' }]);
    s.handleEvents([{ type: 'hit', side: 0, strength: 2, text: 'FLANKE!' }]);
    const step = popups(s).find((p) => p.text === 'SEITSCHRITT');
    const flank = popups(s).find((p) => p.text === 'FLANKE!');
    expect(step).toBeDefined();
    expect(flank).toBeDefined();
    // hinten steht der Kopf höher: die Einblendung auch
    expect(step!.y).toBeLessThan(FLOOR_Y - 230);
    expect(flank!.y).toBeLessThan(FLOOR_Y - 230);
  });

  test('trefferfunke sitzt in der tiefe des verteidigers auch seitlich', () => {
    const s = new FightScreen({ ...quickSetup('boxing', 'judo', 4), mode: 'quick' });
    const def = s.match.fighters[1];
    def.z = 40;
    const at: number[] = [];
    const fx = (s as unknown as { fx: { impact: (x: number) => void } }).fx;
    fx.impact = (x: number) => at.push(x);
    s.handleEvents([{ type: 'hit', side: 0, strength: 2 }]);
    // hinten kleiner: der Abstand vom Fußpunkt schrumpft mit
    expect(at[0]).toBeCloseTo(def.x + def.facing * 14 * depthOf(40).s);
  });
});

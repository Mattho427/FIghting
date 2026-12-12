import { describe, expect, test } from 'vitest';
import { FixedLoop, setRenderAlpha } from '../src/core/loop';
import { blendFigures, FigureHistory } from '../src/render/motion/blend';
import type { RenderFigure } from '../src/render/animator';
import { POSES } from '../src/render/poses';
import { createProfile, defaultAppearance } from '../src/progress/profile';
import { createContext } from '../src/ui/context';
import { DrillScreen } from '../src/ui/drill';
import { FightScreen, quickSetup } from '../src/ui/screens';
import { fakeCtx } from './fakecanvas';
import { FakeKeys, Marker, MemoryStore } from './uikeys';

function fig(ax: number, torso: number, over: Partial<RenderFigure> = {}): RenderFigure {
  const pose = { ...POSES.block, a: { ...POSES.block.a, torso } };
  return { side: 0, pose, ax, ay: 640, mirror: 1, part: 'all', flash: 0, turn: 1, ...over };
}

describe('zwischenbilder', () => {
  test('loop: alpha ist der rest nach den ticks', () => {
    const loop = new FixedLoop(() => {}, () => {});
    loop.advance(25);
    expect(loop.alpha).toBeCloseTo((25 - 1000 / 60) / (1000 / 60), 2);
  });

  test('blend: alpha 0 = vorher, alpha 1 = jetzt, 0,5 = mitte', () => {
    const a = [fig(100, -80)];
    const b = [fig(110, -60)];
    expect(blendFigures(a, b, 0)[0].ax).toBe(100);
    expect(blendFigures(a, b, 1)[0].ax).toBe(110);
    const m = blendFigures(a, b, 0.5)[0];
    expect(m.ax).toBe(105);
    expect(m.pose.a.torso).toBeCloseTo(-70);
    // kürzester Weg über 180°
    const w = blendFigures([fig(0, 170)], [fig(0, -170)], 0.5)[0].pose.a.torso;
    expect(Math.abs(((w % 360) + 360) % 360 - 180)).toBeLessThan(0.01);
  });

  test('blend: anderer mirror oder sprung > 120 px → kein mischen', () => {
    const cur = [fig(300, -60, { mirror: -1 })];
    expect(blendFigures([fig(100, -80)], cur, 0.5)[0]).toBe(cur[0]);
    const jump = [fig(300, -60)];
    expect(blendFigures([fig(100, -80)], jump, 0.5)[0]).toBe(jump[0]);
  });

  test('history: ohne neuen tick friert das bild ein', () => {
    const h = new FigureHistory();
    h.push([fig(100, -80)], 5);
    h.push([fig(110, -60)], 6);
    expect(h.at(0.5)[0].ax).toBe(105);
    h.push([fig(120, -50)], 6);
    expect(h.at(0.3)).toEqual(h.at(0.9));
    expect(h.at(0.3)[0].ax).toBe(120);
  });

  function sums(draw: (c: CanvasRenderingContext2D) => void): [number, number, number] {
    const out: number[] = [];
    for (const a of [0, 0, 1]) {
      setRenderAlpha(a);
      const f = fakeCtx();
      draw(f.ctx);
      out.push(f.sum());
    }
    setRenderAlpha(1);
    return out as [number, number, number];
  }

  test('kampf und übung zeichnen gemischte figuren', () => {
    const k = new FakeKeys();
    const fight = new FightScreen(quickSetup('boxing', 'kickboxing', 3));
    let mixed = false;
    for (let i = 0; i < 400 && !mixed; i++) {
      fight.tick(k.input);
      fight.captureFigures();
      if (i > 120 && i % 5 === 0) {
        const [a0, a0b, a1] = sums((c) => fight.draw(c));
        expect(a0).toBe(a0b);
        if (a0 !== a1) mixed = true;
      }
    }
    expect(mixed).toBe(true);

    const p = createProfile('Kim', 'boxing', defaultAppearance('boxing'), 'k1');
    const ctx = createContext(new MemoryStore([p, null, null]), [p, null, null]);
    ctx.active = 0;
    const drill = new DrillScreen(ctx, 'boxing', 'evade', () => new Marker('gym'), 7);
    let dmixed = false;
    for (let i = 0; i < 400 && !dmixed; i++) {
      drill.tick(k.input);
      if (i > 60 && i % 5 === 0) {
        const [a0, , a1] = sums((c) => drill.draw(c));
        if (a0 !== a1) dmixed = true;
      }
    }
    expect(dmixed).toBe(true);
  });
});

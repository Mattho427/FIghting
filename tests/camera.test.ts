import { describe, expect, test } from 'vitest';
import { AiController } from '../src/ai/ai';
import { FLOOR_Y, VIEW_H, VIEW_W } from '../src/render/arena';
import { Camera, MAX_ZOOM, cameraTarget, toScreen, type View } from '../src/render/camera';
import { layerScale } from '../src/render/texture';
import { createMatch, stepMatch } from '../src/sim/match';
import { STYLE_ORDER } from '../src/sim/styles';
import type { Match } from '../src/sim/types';
import { FightScreen, quickSetup } from '../src/ui/screens';
import { FakeKeys, key } from './uikeys';

function at(dist: number): Match {
  const m = createMatch('boxing', 'boxing', 1);
  m.fighters[0].x = 640 - dist / 2;
  m.fighters[1].x = 640 + dist / 2;
  return m;
}

/** Spielt KI-Kämpfe und ruft f mit jeder neuen Kamera-Ansicht auf. */
function fights(f: (m: Match, v: View, prev: View | null, jumped: boolean) => void): void {
  for (const seed of [1, 2, 3]) {
    const m = createMatch(STYLE_ORDER[seed % STYLE_ORDER.length], 'bjj', seed);
    const ai0 = new AiController(seed);
    const ai1 = new AiController(seed + 50);
    const cam = new Camera();
    let prev: View | null = null;
    let xs = [m.fighters[0].x, m.fighters[1].x];
    for (let t = 0; t < 30000 && !m.result; t++) {
      stepMatch(m, [ai0.decide(m, 0), ai1.decide(m, 1)]);
      cam.update(m);
      const jumped = Math.abs(m.fighters[0].x - xs[0]) > 120 || Math.abs(m.fighters[1].x - xs[1]) > 120;
      xs = [m.fighters[0].x, m.fighters[1].x];
      f(m, cam.view, prev, jumped);
      prev = { ...cam.view };
    }
  }
}

describe('kamera', () => {
  test('kamera: großer abstand → zoom 1, clinch und boden → 1,9', () => {
    expect(cameraTarget(at(720)).zoom).toBeCloseTo(1, 5);
    expect(cameraTarget(at(40)).zoom).toBeCloseTo(MAX_ZOOM, 5);
    expect(MAX_ZOOM).toBeCloseTo(1.9, 5);
    const g = at(300);
    g.phase = 'ground';
    g.ground = { position: 'mount', top: 0, anchorX: 640, dir: 1, pending: null, strike: null, cooldown: [0, 0], idleTicks: 0, changedAt: 0, weight: 30 };
    g.fighters[0].x = 640;
    g.fighters[1].x = 640;
    expect(cameraTarget(g).zoom).toBeCloseTo(MAX_ZOOM, 5);
  });

  test('kamera: beide kämpfer immer ganz im bild (ki-kämpfe)', () => {
    fights((m, v) => {
      for (const f of m.fighters) {
        const l = toScreen(v, f.x - 130, FLOOR_Y);
        const r = toScreen(v, f.x + 130, FLOOR_Y);
        expect(l.x, `tick ${m.tick} links`).toBeGreaterThanOrEqual(-0.5);
        expect(r.x, `tick ${m.tick} rechts`).toBeLessThanOrEqual(VIEW_W + 0.5);
        expect(toScreen(v, f.x, FLOOR_Y - 235).y, `tick ${m.tick} kopf`).toBeGreaterThanOrEqual(100);
        expect(toScreen(v, f.x, FLOOR_Y + 10).y, `tick ${m.tick} boden`).toBeLessThanOrEqual(VIEW_H);
      }
    });
  });

  test('kamera: ausschnitt bleibt in der kulisse', () => {
    fights((_m, v) => {
      const hw = VIEW_W / 2 / v.zoom;
      const hh = VIEW_H / 2 / v.zoom;
      expect(v.zoom).toBeGreaterThanOrEqual(1);
      expect(v.cx - hw).toBeGreaterThanOrEqual(-0.5);
      expect(v.cx + hw).toBeLessThanOrEqual(VIEW_W + 0.5);
      expect(v.cy - hh).toBeGreaterThanOrEqual(-0.5);
      expect(v.cy + hh).toBeLessThanOrEqual(VIEW_H + 0.5);
    });
  });

  test('kamera: weich', () => {
    fights((m, v, prev, jumped) => {
      if (!prev || jumped) return;
      expect(Math.abs(v.zoom - prev.zoom), `tick ${m.tick} zoom`).toBeLessThanOrEqual(0.04);
      expect(Math.abs(v.cx - prev.cx), `tick ${m.tick} mitte`).toBeLessThanOrEqual(25);
    });
  });

  test('kamera: neue runde springt mit', () => {
    const m = at(40);
    const cam = new Camera();
    for (let i = 0; i < 100; i++) {
      m.tick++;
      cam.update(m);
    }
    m.fighters[0].x -= 400;
    m.tick++;
    cam.update(m);
    const t = cameraTarget(m);
    expect(cam.view.zoom).toBeCloseTo(t.zoom, 2);
    expect(cam.view.cx).toBeCloseTo(t.cx, 2);
    expect(cam.view.cy).toBeCloseTo(t.cy, 2);
  });

  test('kamera: kick zoomt kurz und klingt ab', () => {
    const m = at(400);
    const cam = new Camera();
    cam.update(m);
    const base = cam.view.zoom;
    cam.kick(0.05);
    m.tick++;
    cam.update(m);
    expect(cam.view.zoom).toBeGreaterThan(base + 0.02);
    for (let i = 0; i < 60; i++) {
      m.tick++;
      cam.update(m);
    }
    expect(cam.view.zoom).toBeCloseTo(cameraTarget(m).zoom, 2);
  });

  test('kamera: steht still, wenn sich der spieltick nicht ändert', () => {
    const m = at(200);
    const cam = new Camera();
    cam.update(m);
    m.fighters[0].x -= 60;
    const v = { ...cam.view };
    for (let i = 0; i < 30; i++) cam.update(m);
    expect(cam.view).toEqual(v);

    const k = new FakeKeys();
    const s = new FightScreen(quickSetup('boxing', 'judo', 9));
    key(s, k, 'Escape');
    const before = { ...s.camera.view };
    for (let i = 0; i < 30; i++) {
      s.tick(k.input);
      s.captureFigures();
    }
    expect(s.camera.view).toEqual(before);
  });

  test('kamera: focus schiebt zum kämpfer, beide bleiben im bild', () => {
    const m = at(300);
    const plain = cameraTarget(m);
    const toward = cameraTarget(m, 0);
    expect(toward.cx).toBeLessThan(plain.cx);
    for (const f of m.fighters) {
      expect(toScreen(toward, f.x - 130, FLOOR_Y).x).toBeGreaterThanOrEqual(-0.5);
      expect(toScreen(toward, f.x + 130, FLOOR_Y).x).toBeLessThanOrEqual(VIEW_W + 0.5);
    }
  });

  test('layerScale: zoom baut eine ebene höchstens einmal neu', () => {
    expect(layerScale(1, undefined)).toBe(1);
    expect(layerScale(1.3, 1)).toBe(2);
    expect(layerScale(1.9, 2)).toBeNull();
    expect(layerScale(1, 2)).toBeNull();
  });
});

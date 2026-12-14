import { describe, expect, test } from 'vitest';
import type { RenderFigure } from '../src/render/animator';
import type { FigureLook } from '../src/render/figure';
import { NEUTRAL } from '../src/render/motion/figureState';
import { STANCES } from '../src/render/poses';
import { solvePose } from '../src/render/skeleton';
import { endMatch } from '../src/sim/outcome';
import { STYLES } from '../src/sim/styles';
import { REPLAY_TICKS, Recorder, replayView } from '../src/ui/replay';
import { FightScreen, quickSetup, type Screen } from '../src/ui/screens';
import { fakeCtx } from './fakecanvas';
import { FakeKeys, step } from './uikeys';

type Kind = 'quick' | 'sparring' | 'scene';

function started(kind: Kind = 'quick'): { s: FightScreen; k: FakeKeys } {
  const k = new FakeKeys();
  const base = quickSetup('boxing', 'judo', 4);
  const s = new FightScreen(kind === 'scene' ? { ...base, mode: 'quick', scene: () => {} } : { ...base, mode: kind });
  step(s, k, 112);
  return { s, k };
}

/** Tickt bis zum nächsten Bildschirm; gibt die Zahl der Ticks zurück. */
function untilNext(s: FightScreen, k: FakeKeys, max = 600, each?: (n: number) => void): { n: number; next: Screen } {
  let cur: Screen = s;
  let n = 0;
  while (cur === s && n < max) {
    cur = s.tick(k.input) ?? s;
    s.captureFigures();
    n++;
    each?.(n);
  }
  return { n, next: cur };
}

const fig = (ax: number): RenderFigure => ({
  side: 1, pose: STANCES.boxing, ax, ay: 640, mirror: -1, part: 'all', flash: 0, turn: 1,
  state: { ...NEUTRAL, tense: { ...NEUTRAL.tense }, kick: [0, 0] },
});
const looks = (): [FigureLook, FigureLook] => {
  const o = STYLES.boxing.outfit;
  const l: FigureLook = { outfit: o, colors: { topColor: o.topColor, bottomColor: o.bottomColor, accent: o.accent } };
  return [l, { ...l }];
};

describe('k.o.-wiederholung', () => {
  test('wiederholung: nach k.o. vor dem ergebnis', () => {
    const { s, k } = started();
    s.match.fighters[1].health = 0;
    let seen = false;
    const { n, next } = untilNext(s, k, 600, (i) => {
      if (i === 151) seen = s.replaying;
    });
    expect(seen).toBe(true);
    expect(n).toBe(151 + REPLAY_TICKS);
    expect(next.name).toBe('result');
    // gezeichnet wird die Wiederholung mit Balken und Schriftzug
  });

  test('wiederholung: zeichnet balken und schriftzug', () => {
    const { s, k } = started();
    s.match.fighters[1].health = 0;
    for (let i = 0; i < 160; i++) {
      s.tick(k.input);
      s.captureFigures();
    }
    expect(s.replaying).toBe(true);
    const f = fakeCtx();
    s.draw(f.ctx);
    expect(f.texts).toContain('WIEDERHOLUNG');
  });

  test('wiederholung: enter überspringt', () => {
    for (const key of ['Enter', 'Space', 'Escape']) {
      const { s, k } = started();
      s.match.fighters[1].health = 0;
      for (let i = 0; i < 155; i++) {
        s.tick(k.input);
        s.captureFigures();
      }
      expect(s.replaying).toBe(true);
      k.press(key);
      const next = s.tick(k.input);
      expect(next?.name, key).toBe('result');
    }
  });

  test('wiederholung: nicht bei entscheidung, sparring, szene, tko', () => {
    for (const method of ['Entscheidung', 'TKO'] as const) {
      const { s, k } = started();
      endMatch(s.match, 0, method, 'test');
      let any = false;
      const { n } = untilNext(s, k, 600, () => { any ||= s.replaying; });
      expect(any, method).toBe(false);
      expect(n, method).toBe(151);
    }
    for (const kind of ['sparring', 'scene'] as const) {
      const { s, k } = started(kind);
      s.match.fighters[1].health = 0;
      let any = false;
      untilNext(s, k, 600, () => { any ||= s.replaying; });
      expect(any, kind).toBe(false);
    }
  });

  test('wiederholung: aufzeichnung sind kopien', () => {
    const r = new Recorder();
    const figs = [fig(500)];
    r.record(figs, looks());
    r.mark();
    figs[0].ax = 900;
    figs[0].state!.pain = 1;
    const clip = r.clip(60, 30);
    expect(clip.length).toBe(1);
    expect(clip[0].figs[0].ax).toBe(500);
    expect(clip[0].figs[0].state!.pain).toBe(0);
    expect(clip[0].figs[0].pose).not.toBe(STANCES.boxing);
  });

  test('wiederholung: 60 schritte vorher, 30 danach, halb so schnell', () => {
    const r = new Recorder();
    for (let i = 0; i < 100; i++) {
      if (i === 70) r.mark();
      r.record([fig(i)], looks());
    }
    r.impact(600, 500, 8, false);
    for (let i = 100; i < 140; i++) r.record([fig(i)], looks());
    const clip = r.clip(60, 30);
    expect(clip.length).toBe(90);
    expect(clip[0].figs[0].ax).toBe(10);
    expect(clip[89].figs[0].ax).toBe(99);
    expect(REPLAY_TICKS).toBe(2 * 90);
  });

  test('wiederholung: kamera tief, nah und gekippt', () => {
    const r = new Recorder();
    r.mark();
    r.record([fig(700)], looks());
    const [frame] = r.clip(60, 30);
    const head = solvePose(STANCES.boxing, 700, 640, -1).head;
    const v0 = replayView(frame, 0, 1);
    const v1 = replayView(frame, 1, 1);
    expect(v0.zoom).toBeCloseTo(1.7);
    expect(v1.zoom).toBeCloseTo(1.95);
    expect(v0.tilt).toBe(3);
    expect(v0.cx).toBeCloseTo(head.x);
    expect(v0.cy).toBeCloseTo(head.y + 40);
  });
});

import { describe, expect, test } from 'vitest';
import { FightScreen, quickSetup } from '../src/ui/screens';
import type { MatchEvent } from '../src/sim/types';
import { fakeCtx } from './fakecanvas';
import { FakeKeys, step } from './uikeys';

/** Kampfbildschirm nach dem Intro, Gegner ohne eigene Eingaben. */
function started(): { s: FightScreen; k: FakeKeys } {
  const k = new FakeKeys();
  const s = new FightScreen({ ...quickSetup('boxing', 'judo', 4), mode: 'quick' });
  step(s, k, 112);
  return { s, k };
}

const hit = (strength: number, type: 'hit' | 'counter' = 'hit'): MatchEvent => ({ type, side: 0, x: 600, strength });

function ticks(s: FightScreen, k: FakeKeys, n: number): void {
  for (let i = 0; i < n; i++) {
    s.tick(k.input);
    s.captureFigures();
  }
}

describe('trefferstopp', () => {
  test('trefferstopp: harter treffer hält 4 ticks an', () => {
    const { s, k } = started();
    s.handleEvents([hit(5)]);
    expect(s.hitstop).toBe(4);
    const t0 = s.match.tick;
    const f0 = s.frames;
    ticks(s, k, 4);
    expect(s.match.tick).toBe(t0);
    expect(s.frames).toBe(f0);
    ticks(s, k, 1);
    expect(s.match.tick).toBe(t0 + 1);
  });

  test('trefferstopp: konter und niederschlag 6 ticks, leichter treffer keiner', () => {
    const a = started();
    a.s.handleEvents([hit(3, 'counter')]);
    expect(a.s.hitstop).toBe(6);
    const b = started();
    b.s.handleEvents([{ type: 'knockdown', side: 0 }]);
    expect(b.s.hitstop).toBe(6);
    const c = started();
    c.s.handleEvents([{ type: 'legBuckle', side: 0 }]);
    expect(c.s.hitstop).toBe(6);
    const d = started();
    d.s.handleEvents([hit(4)]);
    expect(d.s.hitstop).toBe(0);
  });

  test('trefferstopp: tipper im stillstand kommt danach an', () => {
    const { s, k } = started();
    s.handleEvents([hit(6)]);
    ticks(s, k, 1);
    k.press('KeyJ');
    ticks(s, k, 3);
    expect(s.match.fighters[0].action.kind).not.toBe('strike');
    ticks(s, k, 1);
    expect(s.match.fighters[0].action.kind).toBe('strike');
  });

  test('trefferstopp: esc pausiert auch im stillstand', () => {
    const { s, k } = started();
    s.handleEvents([hit(6)]);
    k.press('Escape');
    ticks(s, k, 1);
    const f = fakeCtx();
    s.draw(f.ctx);
    expect(f.texts).toContain('PAUSE');
  });

  test('trefferstopp: k.o. ohne zusätzlichen stillstand', () => {
    const { s } = started();
    s.handleEvents([hit(9), { type: 'ko', side: 0 }]);
    expect(s.hitstop).toBe(0);
  });
});

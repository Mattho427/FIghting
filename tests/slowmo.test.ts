import { describe, expect, test } from 'vitest';
import { endMatch } from '../src/sim/outcome';
import { FightScreen, quickSetup, type Screen } from '../src/ui/screens';
import { FakeKeys, step } from './uikeys';
import { REPLAY_TICKS } from '../src/ui/replay';

/** Kampfbildschirm nach dem Intro. */
function started(): { s: FightScreen; k: FakeKeys } {
  const k = new FakeKeys();
  const s = new FightScreen({ ...quickSetup('boxing', 'judo', 4), mode: 'quick' });
  step(s, k, 112);
  return { s, k };
}

describe('k.o.-zeitlupe', () => {
  // Nach Kampfende rechnet die Simulation nicht weiter; den Fall bewegt der Animator.
  // Die Zeitlupe verlangsamt deshalb die Animationsschritte (frames).
  test('zeitlupe: nach k.o. läuft die darstellung drittel so schnell', () => {
    const { s, k } = started();
    s.match.fighters[1].health = 0;
    s.tick(k.input);
    s.captureFigures();
    expect(s.match.result?.method).toBe('KO');
    const f0 = s.frames;
    for (let i = 0; i < 90; i++) {
      s.tick(k.input);
      s.captureFigures();
    }
    expect(Math.abs(s.frames - f0 - 30)).toBeLessThanOrEqual(1);
    const f1 = s.frames;
    for (let i = 0; i < 10; i++) {
      s.tick(k.input);
      s.captureFigures();
    }
    expect(s.frames - f1).toBe(10);
  });

  test('zeitlupe: entscheidung und aufgabe ohne zeitlupe; ergebnis kommt nach 150 ticks', () => {
    for (const method of ['Entscheidung', 'Submission'] as const) {
      const { s, k } = started();
      endMatch(s.match, 0, method, 'test');
      const f0 = s.frames;
      let cur: Screen = s;
      let n = 0;
      while (cur === s && n < 400) {
        cur = s.tick(k.input) ?? s;
        s.captureFigures();
        n++;
      }
      expect(n).toBe(151);
      expect(s.frames - f0).toBe(151);
    }
    // nach einem K.o. kommt das Ergebnis nach 150 Bildschirm-Ticks und der Wiederholung
    const { s, k } = started();
    s.match.fighters[1].health = 0;
    let cur: Screen = s;
    let n = 0;
    while (cur === s && n < 400) {
      cur = s.tick(k.input) ?? s;
      s.captureFigures();
      n++;
    }
    expect(n).toBe(151 + REPLAY_TICKS);
  });
});

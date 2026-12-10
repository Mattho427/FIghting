import { AiController } from '../src/ai/ai';
import { createMatch, stepMatch } from '../src/sim/match';
import { STYLE_ORDER } from '../src/sim/styles';
import type { Match, ResultMethod, StyleId } from '../src/sim/types';

const MAX_TICKS = 3 * 7200 + 3 * 180 + 2000;

export function aiFight(a: StyleId, b: StyleId, seed: number): { m: Match; groundTicks: number } {
  const m = createMatch(a, b, seed);
  const ai0 = new AiController(seed * 7 + 1);
  const ai1 = new AiController(seed * 13 + 5);
  let groundTicks = 0;
  for (let t = 0; t < MAX_TICKS && !m.result; t++) {
    stepMatch(m, [ai0.decide(m, 0), ai1.decide(m, 1)]);
    if (m.phase === 'ground' || m.phase === 'submission') groundTicks++;
  }
  return { m, groundTicks };
}

describe('computergegner', () => {
  const methods = new Set<ResultMethod>();

  test('ki gegen ki: 40 kämpfe mit zufälligen stilpaaren enden alle mit ergebnis', () => {
    for (let s = 1; s <= 40; s++) {
      const a = STYLE_ORDER[s % STYLE_ORDER.length];
      const b = STYLE_ORDER[Math.floor(s / STYLE_ORDER.length) % STYLE_ORDER.length];
      const { m } = aiFight(a, b, s);
      expect(m.result, `${a} vs ${b} seed ${s}`).not.toBeNull();
      methods.add(m.result!.method);
    }
  });

  test('über alle kämpfe kommen ko/tko, submission und entscheidung vor', () => {
    const seen = [...methods].sort().join(',');
    expect(methods.has('KO') || methods.has('TKO'), seen).toBe(true);
    expect(methods.has('Submission'), seen).toBe(true);
    expect(methods.has('Entscheidung') || methods.has('Unentschieden'), seen).toBe(true);
  });

  test('bjj-ki landet öfter am boden als boxer-ki', () => {
    let bjj = 0;
    let box = 0;
    for (let s = 1; s <= 6; s++) {
      bjj += aiFight('bjj', 'bjj', s).groundTicks / aiFight('bjj', 'bjj', s).m.tick;
      box += aiFight('boxing', 'boxing', s).groundTicks / aiFight('boxing', 'boxing', s).m.tick;
    }
    expect(bjj).toBeGreaterThan(box * 2);
  });

  test('ki liefert nur gültige eingaben (keine gehaltene taste mit flanke ohne halten)', () => {
    const m = createMatch('bjj', 'boxing', 3);
    const ai = new AiController(9);
    const other = new AiController(10);
    for (let t = 0; t < 2000; t++) {
      const i = ai.decide(m, 0);
      for (const k of Object.keys(i.pressed) as (keyof typeof i.pressed)[]) {
        if (i.pressed[k]) expect(i.held[k]).toBe(true);
      }
      stepMatch(m, [i, other.decide(m, 1)]);
    }
  });
});

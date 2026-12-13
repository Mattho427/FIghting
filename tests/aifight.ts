import { AiController } from '../src/ai/ai';
import { createMatch, stepMatch } from '../src/sim/match';
import type { Match, StyleId } from '../src/sim/types';

const MAX_TICKS = 3 * 7200 + 3 * 180 + 2000;

/** KI gegen KI bis zum Ergebnis; zählt die Ticks am Boden. */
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

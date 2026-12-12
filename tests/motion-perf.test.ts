import { describe, expect, test } from 'vitest';
import { AiController } from '../src/ai/ai';
import { Animator } from '../src/render/animator';
import { createMatch, stepMatch } from '../src/sim/match';

describe('bewegung: leistung', () => {
  test('animator: ein tick für beide figuren im mittel < 0,3 ms', () => {
    const run = (ticks: number) => {
      const m = createMatch('muaythai', 'bjj', 7);
      const ai0 = new AiController(7);
      const ai1 = new AiController(57);
      const anim = new Animator();
      let spent = 0;
      let n = 0;
      for (let t = 0; t < ticks && !m.result; t++) {
        stepMatch(m, [ai0.decide(m, 0), ai1.decide(m, 1)]);
        const t0 = performance.now();
        anim.update(m);
        spent += performance.now() - t0;
        n++;
      }
      return spent / n;
    };
    run(300); // aufwärmen
    expect(run(2000)).toBeLessThan(0.3);
  });
});

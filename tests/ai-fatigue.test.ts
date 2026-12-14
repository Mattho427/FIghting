import { describe, expect, test } from 'vitest';
import { AiController } from '../src/ai/ai';
import { emptyButtons, makeIntent } from '../src/core/input';
import { createMatch, stepMatch } from '../src/sim/match';
import type { Match } from '../src/sim/types';
import { zoneOf } from '../src/sim/zones';

const IDLE = makeIntent(emptyButtons(), emptyButtons());

/** Lässt die KI (Seite 1) gegen einen stehenden Gegner arbeiten und zählt ihre Schläge nach Zone. */
function count(setup: (m: Match) => void): { all: number; body: number } {
  let all = 0;
  let body = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const m = createMatch('muaythai', 'kickboxing', seed);
    const ai = new AiController(seed * 7 + 1);
    let last = -1;
    for (let t = 0; t < 1500 && !m.result; t++) {
      setup(m);
      stepMatch(m, [IDLE, ai.decide(m, 1)]);
      const a = m.fighters[1].action;
      if (a.kind === 'strike' && a.frame <= 1 && m.tick !== last) {
        last = m.tick;
        all++;
        if (zoneOf(a.move) === 'body') body++;
      }
    }
  }
  return { all, body };
}

describe('ki teilt sich die kraft ein', () => {
  test('mit schweren armen greift sie seltener an', () => {
    const fresh = count((m) => { m.fighters[1].arms = 0; m.fighters[1].stamina = 100; });
    const heavy = count((m) => { m.fighters[1].arms = 80; m.fighters[1].stamina = 100; });
    expect(fresh.all).toBeGreaterThan(20);
    expect(heavy.all).toBeLessThan(fresh.all * 0.8);
  });

  test('bekommt der gegner keine luft, geht sie zum körper', () => {
    const normal = count((m) => { m.fighters[0].winded = 0; });
    const winded = count((m) => { m.fighters[0].winded = 30; m.fighters[0].stamina = Math.max(m.fighters[0].stamina, 50); });
    expect(winded.body / Math.max(1, winded.all)).toBeGreaterThan(normal.body / Math.max(1, normal.all) + 0.15);
  });
});

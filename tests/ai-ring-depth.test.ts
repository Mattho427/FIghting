import { describe, expect, test } from 'vitest';
import { AiController } from '../src/ai/ai';
import { emptyButtons, makeIntent, type Buttons, type Intent } from '../src/core/input';
import { random } from '../src/core/rng';
import { createMatch, stepMatch } from '../src/sim/match';
import type { Match, StyleId } from '../src/sim/types';

class Player {
  private prev: Buttons = emptyButtons();
  intent(now: Buttons): Intent {
    const i = makeIntent(this.prev, now);
    this.prev = now;
    return i;
  }
}

function hold(...keys: (keyof Buttons)[]): Buttons {
  const b = emptyButtons();
  for (const k of keys) b[k] = true;
  return b;
}

function withFootwork(m: Match, side: 0 | 1, footwork: number): void {
  const f = m.fighters[side];
  f.style = { ...f.style, stats: { ...f.style.stats, footwork } };
}

/**
 * Der Spieler (Seite 0) geht heran und schlägt alle 40 Ticks; zählt die Seitschritte der KI,
 * die beginnen, während ein Schlag des Spielers ausholt (getrennt nach Bogen- und geraden Schlägen).
 */
function sidestepsAgainst(keys: (keyof Buttons)[], footwork: number, seeds = 12, style: StyleId = 'boxing'): { straight: number; arc: number } {
  let straight = 0;
  let arc = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    const m = createMatch(style, style, seed);
    withFootwork(m, 1, footwork);
    const ai = new AiController(seed * 7 + 1);
    const p = new Player();
    const rng = { seed: seed * 31 + 5 };
    let next = 30;
    for (let t = 0; t < 3000 && !m.result; t++) {
      const me = m.fighters[0];
      const opp = m.fighters[1];
      const toward = opp.x > me.x ? 'right' : 'left';
      let now = emptyButtons();
      if (m.phase === 'distance' && (me.action.kind === 'idle' || me.action.kind === 'walk')) {
        if (Math.abs(opp.x - me.x) > 70) now = hold(toward);
        else if (m.tick >= next) {
          now = hold(keys[Math.floor(random(rng) * keys.length)]);
          next = m.tick + 40;
        }
      }
      const before = opp.action.kind;
      stepMatch(m, [p.intent(now), ai.decide(m, 1)]);
      const now2 = m.fighters[1].action.kind as string;
      if (before !== 'sidestep' && now2 === 'sidestep' && me.action.kind === 'strike') {
        if (me.action.move.arc) arc++;
        else straight++;
      }
    }
  }
  return { straight, arc };
}

describe('ki: raumtiefe', () => {
  test('ki tritt gegen gerade schläge zur seite, mit guter beinarbeit öfter', () => {
    const good = sidestepsAgainst(['light', 'heavy'], 95);
    const poor = sidestepsAgainst(['light', 'heavy'], 20);
    expect(good.straight).toBeGreaterThan(5);
    expect(good.straight).toBeGreaterThan(poor.straight);
  });

  test('ki tritt nicht gegen bogenschläge zur seite', () => {
    // Boxer: L ist der Haken
    const r = sidestepsAgainst(['kick'], 95);
    expect(r.arc).toBe(0);
  });

  test('ki schlägt keinen geraden schlag neben der linie', () => {
    let arcs = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const m = createMatch('boxing', 'boxing', seed);
      const [p, me] = m.fighters;
      p.x = 600;
      me.x = 650;
      p.z = 30;
      me.aim = 0;
      me.facing = -1;
      const ai = new AiController(seed);
      for (let t = 0; t < 5; t++) {
        const i = ai.decide(m, 1);
        // gerade Schläge: J und K ohne ↓ (↓ + J ist die Finte, ↓ + K der Körperhaken)
        expect(i.pressed.light && !i.held.down, `seed ${seed}`).toBe(false);
        expect(i.pressed.heavy && !i.held.down, `seed ${seed}`).toBe(false);
        // ↓ + L ist beim Boxer der Uppercut (gerade)
        expect(i.pressed.kick && i.held.down, `seed ${seed}`).toBe(false);
        if ((i.pressed.kick && !i.held.down) || (i.pressed.heavy && i.held.down)) arcs++;
      }
    }
    expect(arcs).toBeGreaterThan(0);
  });

  test('ki antwortet auf seitschritte mit bogenschlägen', () => {
    let arcs = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const m = createMatch('boxing', 'boxing', seed);
      const [p, me] = m.fighters;
      p.x = 600;
      me.x = 660;
      me.facing = -1;
      p.action = { kind: 'sidestep', dir: 1, frame: 7, total: 12 };
      p.actionTicks = 7;
      p.z = 14;
      const ai = new AiController(seed);
      const i = ai.decide(m, 1);
      if ((i.pressed.kick && !i.held.down) || (i.pressed.heavy && i.held.down)) arcs++;
    }
    expect(arcs).toBeGreaterThanOrEqual(20);
  });

  test('ki gegen ki: es wird zur seite getreten, und jeder seitschritt hält die leertaste', () => {
    let steps = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const m = createMatch('karate', 'kickboxing', seed);
      const ais = [new AiController(seed), new AiController(seed + 100)];
      for (let t = 0; t < 6000 && !m.result; t++) {
        const intents: [Intent, Intent] = [ais[0].decide(m, 0), ais[1].decide(m, 1)];
        const before = m.fighters.map((f) => f.action.kind);
        stepMatch(m, intents);
        for (const s of [0, 1] as const) {
          if (before[s] !== 'sidestep' && m.fighters[s].action.kind === 'sidestep') {
            steps++;
            expect(intents[s].held.block).toBe(true);
          }
        }
      }
    }
    expect(steps).toBeGreaterThan(3);
  });
});

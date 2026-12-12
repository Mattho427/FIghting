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

  test('ringer-ki kontert ankommende kicks mit shoot, boxer-ki kaum', () => {
    const counterShoots = (me: StyleId) => {
      let n = 0;
      for (let s = 1; s <= 40; s++) {
        const m = createMatch(me, 'kickboxing', s);
        m.fighters[0].x = 500;
        m.fighters[1].x = 590;
        const ai = new AiController(s * 3 + 1);
        for (let t = 0; t < 16; t++) {
          const kick = { left: false, right: false, up: false, down: false, light: false, heavy: false, kick: t === 0, block: false, grab: false };
          stepMatch(m, [ai.decide(m, 0), { held: kick, pressed: kick }]);
          const a = m.fighters[0].action;
          if (a.kind === 'grapple' && a.grapple === 'shoot') { n++; break; }
        }
      }
      return n;
    };
    const wrestler = counterShoots('wrestling');
    expect(wrestler).toBeGreaterThanOrEqual(8);
    expect(wrestler).toBeGreaterThan(counterShoots('boxing') * 3);
  });

  test('balance: kein stil gewinnt mehr als 85 % seiner kämpfe (10 kämpfe je paarung)', () => {
    const won: Record<string, number> = {};
    const played: Record<string, number> = {};
    for (const a of STYLE_ORDER) for (const b of STYLE_ORDER) {
      if (a === b) continue;
      for (let s = 1; s <= 10; s++) {
        const { m } = aiFight(a, b, s * 37 + 11);
        played[a] = (played[a] ?? 0) + 1;
        played[b] = (played[b] ?? 0) + 1;
        if (m.result!.winner !== null) {
          const w = m.fighters[m.result!.winner].style.id;
          won[w] = (won[w] ?? 0) + 1;
        }
      }
    }
    for (const id of STYLE_ORDER) {
      const rate = (won[id] ?? 0) / played[id];
      expect(rate, id).toBeLessThanOrEqual(0.85);
      expect(rate, id).toBeGreaterThanOrEqual(0.15);
    }
  }, 60000);

  test('reaktionszeit ist einstellbar: eine langsamere ki wehrt seltener ab', () => {
    const defences = (reaction: number) => {
      let n = 0;
      for (let s = 1; s <= 40; s++) {
        const m = createMatch('boxing', 'kickboxing', s);
        m.fighters[0].x = 500;
        m.fighters[1].x = 590;
        const ai = new AiController(s * 3 + 1, reaction);
        for (let t = 0; t < 16; t++) {
          const kick = { left: false, right: false, up: false, down: false, light: false, heavy: false, kick: t === 0, block: false, grab: false };
          stepMatch(m, [ai.decide(m, 0), { held: kick, pressed: kick }]);
          const k = m.fighters[0].action.kind;
          if (k === 'block' || k === 'duck') { n++; break; }
        }
      }
      return n;
    };
    expect(defences(14)).toBeGreaterThan(5);
    expect(defences(40)).toBe(0);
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
  test('ki schießt mit zum gegner + I, nie mit ↓', () => {
    const shots: boolean[] = [];
    for (let seed = 1; seed <= 4; seed++) {
      const m = createMatch('wrestling', 'wrestling', seed);
      const ais = [new AiController(seed * 7 + 1), new AiController(seed * 13 + 5)];
      for (let t = 0; t < 3000 && !m.result; t++) {
        const phase = m.phase;
        const ins: [ReturnType<AiController['decide']>, ReturnType<AiController['decide']>] = [ais[0].decide(m, 0), ais[1].decide(m, 1)];
        if (phase === 'distance') for (const i of ins) if (i.pressed.grab) shots.push(i.held.down);
        stepMatch(m, ins);
      }
    }
    expect(shots.length).toBeGreaterThan(0);
    expect(shots.filter((d) => d)).toEqual([]);
  });
});

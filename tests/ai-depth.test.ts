import { AiController } from '../src/ai/ai';
import { AttackMemory } from '../src/ai/memory';
import { emptyButtons, makeIntent, type Buttons, type Intent } from '../src/core/input';
import { ARENA_RIGHT } from '../src/sim/constants';
import { createMatch, stepMatch } from '../src/sim/match';
import { STYLE_ORDER } from '../src/sim/styles';
import type { Match } from '../src/sim/types';

/** Spieler-Skript: liefert gehaltene Tasten; Flanken bildet `Player` selbst. */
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

const actionable = (m: Match, s: 0 | 1) => ['idle', 'walk'].includes(m.fighters[s].action.kind);

describe('mustererkennung', () => {
  test('memory: lernt jab→cross nach 3 wiederholungen', () => {
    const mem = new AttackMemory(3);
    for (const id of ['jab', 'cross', 'jab', 'cross', 'jab']) mem.observe(id);
    expect(mem.predict()).toBeNull();
    for (const id of ['cross', 'jab']) mem.observe(id);
    expect(mem.predict()).toBe('cross');
  });

  test('memory: ohne klares muster keine vorhersage', () => {
    const mem = new AttackMemory(3);
    for (const id of ['jab', 'cross', 'jab', 'hook', 'jab', 'lowKick', 'jab', 'cross', 'jab', 'hook', 'jab', 'lowKick', 'jab']) mem.observe(id);
    expect(mem.predict()).toBeNull();
  });
});

describe('ki-tiefe', () => {
  test('ki: durchschaut wiederholte angriffe', () => {
    let early = [0, 0];
    let late = [0, 0];
    // 24 Kämpfe: einzelne Kämpfe streuen stark, erst die Summe zeigt den Lerneffekt
    for (let seed = 1; seed <= 24; seed++) {
      const m = createMatch('boxing', 'boxing', seed);
      const ai = new AiController(seed * 11 + 3);
      const p = new Player();
      const outcomes: boolean[] = [];
      let n = 0;
      let next = 30;
      for (let t = 0; t < 4000 && outcomes.length < 30 && !m.result; t++) {
        const me = m.fighters[0];
        const dist = Math.abs(m.fighters[1].x - me.x);
        const toward = m.fighters[1].x > me.x ? 'right' : 'left';
        let now = emptyButtons();
        if (m.phase === 'distance' && actionable(m, 0)) {
          if (dist > 82) now = hold(toward);
          else if (m.tick >= next) {
            now = hold(n % 2 === 0 ? 'light' : 'heavy');
            n++;
            next = m.tick + 40;
          }
        }
        stepMatch(m, [p.intent(now), ai.decide(m, 1)]);
        for (const e of m.events) {
          if (e.side !== 0) continue;
          if (e.type === 'hit' || e.type === 'counter') outcomes.push(false);
          if (e.type === 'block' || (e.type === 'whiff' && e.text === 'AUSGEWICHEN')) outcomes.push(true);
        }
      }
      const rate = (xs: boolean[]) => [xs.filter(Boolean).length, xs.length];
      const a = rate(outcomes.slice(0, 10));
      const b = rate(outcomes.slice(10, 30));
      early = [early[0] + a[0], early[1] + a[1]];
      late = [late[0] + b[0], late[1] + b[1]];
    }
    expect(late[1]).toBeGreaterThan(20);
    expect(late[0] / late[1]).toBeGreaterThan(early[0] / early[1]);
  });

  test('ki: fällt auf dauer-finten immer seltener herein', () => {
    let first = 0;
    let second = 0;
    for (const seed of [1, 2, 3, 4, 5]) {
      const m = createMatch('boxing', 'boxing', seed);
      const ai = new AiController(seed * 17 + 1);
      const p = new Player();
      let feints = 0;
      let next = 20;
      for (let t = 0; t < 2000 && feints <= 20 && !m.result; t++) {
        const me = m.fighters[0];
        const dist = Math.abs(m.fighters[1].x - me.x);
        const toward = m.fighters[1].x > me.x ? 'right' : 'left';
        let now = hold('down');
        if (m.phase === 'distance' && ['idle', 'walk', 'duck'].includes(me.action.kind)) {
          if (dist > 100) now = hold(toward);
          else if (m.tick >= next) {
            now = hold('down', 'light');
            feints++;
            next = m.tick + 40;
          }
        }
        stepMatch(m, [p.intent(now), ai.decide(m, 1)]);
        for (const e of m.events) {
          if (e.type !== 'feinted' || e.side !== 0) continue;
          if (feints <= 10) first++;
          else second++;
        }
      }
    }
    expect(first).toBeGreaterThan(0);
    expect(second).toBeLessThan(first);
  });

  test('ki: dreht sich aus den seilen heraus', () => {
    const m = createMatch('boxing', 'boxing', 3);
    m.fighters[1].x = ARENA_RIGHT - 4;
    m.fighters[0].x = ARENA_RIGHT - 70;
    const ai = new AiController(9);
    const p = new Player();
    let pivots = 0;
    for (let t = 0; t < 300 && pivots === 0; t++) {
      // Spieler drängt nur (läuft zum Gegner), schlägt nicht
      const toward = m.fighters[1].x > m.fighters[0].x ? 'right' : 'left';
      stepMatch(m, [p.intent(hold(toward)), ai.decide(m, 1)]);
      pivots += m.events.filter((e) => e.type === 'pivot' && e.side === 1).length;
    }
    expect(pivots).toBeGreaterThan(0);
  });

  test('ki: nutzt finten und wechselt die auslage', () => {
    let feints = 0;
    let switches = 0;
    for (let s = 1; s <= 10; s++) {
      const a = STYLE_ORDER[s % STYLE_ORDER.length];
      const b = STYLE_ORDER[(s * 3) % STYLE_ORDER.length];
      const m = createMatch(a, b, s);
      const ai0 = new AiController(s * 7 + 1);
      const ai1 = new AiController(s * 13 + 5);
      const was = ['', ''];
      for (let t = 0; t < 4000 && !m.result; t++) {
        stepMatch(m, [ai0.decide(m, 0), ai1.decide(m, 1)]);
        for (const f of m.fighters) {
          if (f.action.kind === 'feint' && was[f.side] !== 'feint') feints++;
          was[f.side] = f.action.kind;
        }
        switches += m.events.filter((e) => e.type === 'stanceSwitch').length;
      }
    }
    expect(feints).toBeGreaterThan(0);
    expect(switches).toBeGreaterThan(0);
  });
});


import { describe, expect, test } from 'vitest';
import { createMatch } from '../src/sim/match';
import { FIGHT_STYLES, STYLES } from '../src/sim/styles';
import type { Match, MatchEvent, ResultMethod, Side } from '../src/sim/types';
import { aiBout, champion, createTournament, playerOpponent, recordPlayer, ROUND_REACTION, ROUND_STRENGTH } from '../src/modes/tournament';
import { carryHealth, readBest, survivalFoe, writeBest } from '../src/modes/survival';
import { CHALLENGES, ChallengeWatch, judgeChallenge, markDone, readDone } from '../src/modes/challenges';

class MemKv {
  data = new Map<string, string>();
  getItem(k: string) { return this.data.get(k) ?? null; }
  setItem(k: string, v: string) { this.data.set(k, v); }
}

describe('turnier', () => {
  test('acht teilnehmer, du auf platz 0, stile aus allen elf, gleich bei gleichem seed', () => {
    const t = createTournament('judo', 5);
    expect(t.entrants).toHaveLength(8);
    expect(t.entrants[0].style).toBe('judo');
    expect(t.entrants[0].name).toBe('DU');
    for (const e of t.entrants) expect(FIGHT_STYLES).toContain(e.style);
    expect(new Set(t.entrants.map((e) => e.name)).size).toBe(8);
    expect(createTournament('judo', 5)).toEqual(t);
    expect(createTournament('judo', 6).entrants).not.toEqual(t.entrants);
    expect(playerOpponent(t)).toBe(1);
    expect(t.round).toBe(0);
  });

  test('gegner werden je runde stärker', () => {
    expect(ROUND_STRENGTH).toEqual([0.85, 0.95, 1]);
    expect(ROUND_REACTION).toEqual([16, 13, 10]);
  });

  test('sieg: halbfinale gegen einen sieger der nachbarpaarung, dann finale, dann champion', () => {
    const t = createTournament('boxing', 3);
    recordPlayer(t, true);
    expect(t.round).toBe(1);
    expect(t.stages[1]).toHaveLength(4);
    expect(t.stages[1][0]).toBe(0);
    expect([2, 3]).toContain(playerOpponent(t));
    expect([4, 5]).toContain(t.stages[1][2]);
    recordPlayer(t, true);
    expect(t.round).toBe(2);
    expect([4, 5, 6, 7]).toContain(playerOpponent(t));
    expect(champion(t)).toBeNull();
    recordPlayer(t, true);
    expect(champion(t)).toBe(0);
    expect(t.out).toBe(false);
  }, 60000);

  test('niederlage: ausgeschieden, der rest wird zu ende gekämpft', () => {
    const t = createTournament('boxing', 4);
    recordPlayer(t, false);
    expect(t.out).toBe(true);
    expect(t.stages[1][0]).toBe(1);
    const c = champion(t);
    expect(c).not.toBeNull();
    expect(c).not.toBe(0);
  }, 60000);

  test('ki gegen ki endet immer mit einem sieger', () => {
    for (let s = 1; s <= 4; s++) {
      const w: Side = aiBout(STYLES.boxing!, STYLES.boxing!, s);
      expect([0, 1]).toContain(w);
    }
  }, 60000);
});

describe('überleben', () => {
  test('jeder sieg macht den nächsten gegner stärker, mit grenzen', () => {
    expect(survivalFoe(0, 1).strength).toBeCloseTo(0.75);
    expect(survivalFoe(0, 1).reaction).toBe(16);
    expect(survivalFoe(3, 1).strength).toBeCloseTo(0.9);
    expect(survivalFoe(3, 1).reaction).toBe(13);
    expect(survivalFoe(20, 1).strength).toBeCloseTo(1.15);
    expect(survivalFoe(20, 1).reaction).toBe(8);
    expect(FIGHT_STYLES).toContain(survivalFoe(2, 9).style);
    expect(survivalFoe(2, 9)).toEqual(survivalFoe(2, 9));
  });

  test('leben trägt sich weiter, +25, höchstens 100', () => {
    expect(carryHealth(40)).toBe(65);
    expect(carryHealth(90)).toBe(100);
    expect(carryHealth(0)).toBe(25);
    expect(carryHealth(-5)).toBe(25);
  });

  test('bestwert: nur höher überschreibt, ohne speicher kein absturz', () => {
    const kv = new MemKv();
    expect(readBest(kv)).toBe(0);
    writeBest(kv, 4);
    writeBest(kv, 2);
    expect(readBest(kv)).toBe(4);
    expect(readBest(null)).toBe(0);
    expect(() => writeBest(null, 3)).not.toThrow();
  });
});

describe('herausforderungen', () => {
  const end = (m: Match, winner: Side | null, method: ResultMethod, round = 1) => {
    m.result = { winner, method, round, timeTicks: 600, detail: '' };
    return m;
  };
  const watchWith = (m: Match, events: MatchEvent[]) => {
    const w = new ChallengeWatch();
    m.events = events;
    w.observe(m);
    return w;
  };
  const byId = (id: string) => CHALLENGES.find((c) => c.id === id)!;

  test('sechs aufgaben mit stil, gegner und ort', () => {
    expect(CHALLENGES.map((c) => c.id)).toEqual(['kicksOnly', 'round1', 'submission', 'halfHealth', 'stayUp', 'roof']);
    expect(byId('kicksOnly').p1).toBe('taekwondo');
    expect(byId('submission').venue).toBe('cage');
    expect(byId('halfHealth').p1Health).toBe(50);
    expect(byId('roof').venue).toBe('roof');
  });

  test('ohne sieg oder abgebrochen nie geschafft', () => {
    for (const c of CHALLENGES) {
      const m = createMatch(c.p1, c.p2, 1);
      expect(judgeChallenge(c, m, new ChallengeWatch())).not.toBeNull();
      expect(judgeChallenge(c, end(m, 1, 'KO'), new ChallengeWatch())).not.toBeNull();
    }
  });

  test('nur tritte: ein gelandeter schlag im stand verdirbt es, ein block nicht', () => {
    const c = byId('kicksOnly');
    const m = end(createMatch(c.p1, c.p2, 1), 0, 'KO', 2);
    expect(judgeChallenge(c, m, watchWith(m, [{ type: 'hit', side: 0, strike: 'kick' }, { type: 'block', side: 0, strike: 'punch' }, { type: 'hit', side: 1, strike: 'punch' }]))).toBeNull();
    expect(judgeChallenge(c, m, watchWith(m, [{ type: 'counter', side: 0, strike: 'punch' }]))).not.toBeNull();
  });

  test('schnelles ende, abklopfen, dach: siegart und runde zählen', () => {
    const r1 = byId('round1');
    expect(judgeChallenge(r1, end(createMatch(r1.p1, r1.p2, 1), 0, 'TKO', 1), new ChallengeWatch())).toBeNull();
    expect(judgeChallenge(r1, end(createMatch(r1.p1, r1.p2, 1), 0, 'KO', 2), new ChallengeWatch())).not.toBeNull();
    const sub = byId('submission');
    expect(judgeChallenge(sub, end(createMatch(sub.p1, sub.p2, 1), 0, 'Submission', 3), new ChallengeWatch())).toBeNull();
    expect(judgeChallenge(sub, end(createMatch(sub.p1, sub.p2, 1), 0, 'Entscheidung', 3), new ChallengeWatch())).not.toBeNull();
    const roof = byId('roof');
    expect(judgeChallenge(roof, end(createMatch(roof.p1, roof.p2, 1), 0, 'KO', 3), new ChallengeWatch())).toBeNull();
    expect(judgeChallenge(roof, end(createMatch(roof.p1, roof.p2, 1), 0, 'Entscheidung', 3), new ChallengeWatch())).not.toBeNull();
    const half = byId('halfHealth');
    expect(judgeChallenge(half, end(createMatch(half.p1, half.p2, 1), 0, 'Entscheidung', 3), new ChallengeWatch())).toBeNull();
  });

  test('bleib stehen: ein takedown oder wurf des gegners verdirbt es, deiner nicht', () => {
    const c = byId('stayUp');
    const m = end(createMatch(c.p1, c.p2, 1), 0, 'Entscheidung', 3);
    expect(judgeChallenge(c, m, watchWith(m, [{ type: 'takedown', side: 0 }]))).toBeNull();
    expect(judgeChallenge(c, m, watchWith(m, [{ type: 'throw', side: 1 }]))).not.toBeNull();
  });

  test('geschafft wird gemerkt', () => {
    const kv = new MemKv();
    expect(readDone(kv).size).toBe(0);
    markDone(kv, 'roof');
    markDone(kv, 'roof');
    markDone(kv, 'round1');
    expect([...readDone(kv)].sort()).toEqual(['roof', 'round1']);
    expect(readDone(null).size).toBe(0);
    kv.setItem('underground-fight.challenges', 'kaputt');
    expect(readDone(kv).size).toBe(0);
  });
});

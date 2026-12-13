import { AiController } from '../src/ai/ai';
import { applyHit } from '../src/sim/damage';
import { JUDGES, scoreRound, verdict } from '../src/sim/judges';
import { createMatch, stepMatch } from '../src/sim/match';
import { checkFinish } from '../src/sim/outcome';
import type { Match } from '../src/sim/types';
import { place, run, seedWhere, tap } from './helpers';

function withRound(strike: [number, number], grapple: [number, number], knockdowns: [number, number] = [0, 0]): Match {
  const m = createMatch('boxing', 'bjj', 7);
  Object.assign(m.rounds[0], { strike, grapple, knockdowns });
  scoreRound(m, 0);
  return m;
}

const round = (m: Match, r = 0) => m.cards.map((c) => c[r]);

describe('punktrichter', () => {
  test('richter: klare runde 10:9 bei allen', () => {
    const m = withRound([20, 2], [0, 0]);
    expect(JUDGES.map((j) => j.name)).toEqual(['Okafor', 'Weber', 'Lindqvist']);
    expect(round(m)).toEqual([[10, 9], [10, 9], [10, 9]]);
  });

  test('richter: niederschlag und doppelte punkte gibt 10:8', () => {
    const m = withRound([14, 4], [0, 0], [0, 1]);
    expect(round(m)).toEqual([[10, 8], [10, 8], [10, 8]]);
    const two = withRound([6, 5], [0, 0], [0, 2]);
    expect(round(two)).toEqual([[10, 8], [10, 8], [10, 8]]);
  });

  test('richter: nichts passiert gibt 10:10', () => {
    expect(round(withRound([0, 0], [0, 0]))).toEqual([[10, 10], [10, 10], [10, 10]]);
  });

  test('richter: schläger- und ringer-richter können verschieden werten', () => {
    const m = withRound([10, 0], [0, 10.5]);
    const [okafor, , lindqvist] = round(m);
    expect(okafor).toEqual([10, 9]);
    expect(lindqvist).toEqual([9, 10]);
  });
});

describe('urteil', () => {
  function cards(...c: [number, number][][]): Match {
    const m = createMatch('boxing', 'bjj', 1);
    m.round = 3;
    m.cards = c;
    return m;
  }

  test('urteil: geteilte entscheidung aus 2:1 zetteln', () => {
    const m = cards([[10, 9], [10, 9], [9, 10]], [[9, 10], [9, 10], [10, 9]], [[10, 9], [10, 9], [10, 9]]);
    const r = verdict(m);
    expect(r.method).toBe('Entscheidung');
    expect(r.winner).toBe(0);
    expect(r.cards).toEqual([[29, 28], [28, 29], [30, 27]]);
    expect(r.detail).toBe('geteilt 29:28, 28:29, 30:27');
  });

  test('urteil: einstimmig und mehrheit', () => {
    const all = verdict(cards([[10, 9], [10, 9], [10, 9]], [[10, 9], [9, 10], [10, 9]], [[10, 9], [10, 10], [10, 9]]));
    expect(all.detail).toBe('einstimmig 30:27, 29:28, 30:28');
    const maj = verdict(cards([[10, 9], [10, 9], [10, 9]], [[10, 9], [9, 10], [10, 10]], [[10, 9], [10, 10], [10, 9]]));
    expect(maj.winner).toBe(0);
    expect(maj.detail).toBe('Mehrheit 30:27, 29:29, 30:28');
  });

  test('urteil: unentschieden bei gleichstand der richter, winner null', () => {
    const split = verdict(cards([[10, 9], [10, 9], [9, 10]], [[9, 10], [9, 10], [10, 9]], [[10, 10], [10, 10], [10, 10]]));
    expect(split.winner).toBeNull();
    expect(split.method).toBe('Unentschieden');
    expect(split.detail).toBe('geteiltes Unentschieden 29:28, 28:29, 30:30');
    const even = verdict(cards([[10, 10], [10, 10], [10, 10]], [[10, 10], [10, 10], [10, 10]], [[10, 10], [10, 10], [10, 10]]));
    expect(even.winner).toBeNull();
    expect(even.detail).toBe('einstimmig unentschieden 30:30, 30:30, 30:30');
  });

  test('urteil: k.o. hat keine zettel', () => {
    const m = createMatch('boxing', 'bjj', 1);
    m.fighters[1].health = 0;
    checkFinish(m);
    expect(m.result?.method).toBe('KO');
    expect(m.result?.cards).toBeUndefined();
  });

  test('urteil: gleiche saat gleiche zettel', () => {
    const fight = () => {
      const m = createMatch('kickboxing', 'wrestling', 5, { roundTicks: 900, breakTicks: 10 });
      const a = new AiController(3);
      const b = new AiController(4);
      for (let t = 0; t < 5000 && !m.result; t++) stepMatch(m, [a.decide(m, 0), b.decide(m, 1)]);
      return m;
    };
    const x = fight();
    const y = fight();
    expect(x.cards).toEqual(y.cards);
    expect(x.result).toEqual(y.result);
    expect(x.cards[0].length).toBeGreaterThan(0);
  });

  test('entscheidung nach drei runden trägt zettel', () => {
    const m = createMatch('boxing', 'bjj', 1, { roundTicks: 60, breakTicks: 5 });
    run(m, 3 * 70);
    expect(m.result?.cards).toHaveLength(3);
  });
});

describe('punktarten', () => {
  test('punkte: takedown zählt als ringen, treffer als schlag, niederschlag als niederschlag', () => {
    const hit = createMatch('boxing', 'bjj', 1);
    applyHit(hit, 0, hit.fighters[0].style.moves.k!, 1, { blocked: false, counter: false });
    expect(hit.rounds[0].strike[0]).toBeGreaterThan(0);
    expect(hit.rounds[0].grapple[0]).toBe(0);

    const td = createMatch('bjj', 'boxing', 1);
    place(td, 500, 590);
    td.rng.seed = seedWhere(true);
    run(td, 40, tap({ grab: true }, { down: true }));
    expect(td.phase).toBe('ground');
    expect(td.rounds[0].grapple[0]).toBeGreaterThan(0);
    expect(td.rounds[0].strike[0]).toBe(0);

    const kd = createMatch('boxing', 'bjj', 1);
    kd.fighters[1].daze = 100;
    checkFinish(kd);
    expect(kd.rounds[0].knockdowns).toEqual([0, 1]);
    expect(kd.score[0][0]).toBe(8);
  });
});

import { describe, expect, test } from 'vitest';
import { applyHit } from '../src/sim/damage';
import { enterGround } from '../src/sim/ground';
import { createMatch } from '../src/sim/match';
import { countTakedown, emptyTally, fightTally } from '../src/sim/tally';
import type { Match } from '../src/sim/types';
import { IDLE, intent, place, run, seedWhere, tap } from './helpers';

const t0 = (m: Match, r = 0) => m.rounds[r].tally[0];
const move = (m: Match, key: 'j' | 'k' | 'l' | 'downK' | 'downL', side: 0 | 1 = 0) => m.fighters[side].style.moves[key]!;

describe('der trainer zählt mit', () => {
  test('ein schlag im stand zählt als geworfen', () => {
    const m = createMatch('boxing', 'boxing', 1);
    place(m, 560, 720);
    run(m, 1, tap({ light: true }));
    expect(t0(m).thrown).toBe(1);
    expect(t0(m).landed).toBe(0);
  });

  test('saubere treffer zählen nach zone, geblockte nicht', () => {
    const m = createMatch('kickboxing', 'boxing', 1);
    applyHit(m, 0, move(m, 'j'), 1, { blocked: false, counter: false });
    applyHit(m, 0, move(m, 'downK'), 1, { blocked: false, counter: false });
    applyHit(m, 0, move(m, 'downL'), 1, { blocked: false, counter: false });
    applyHit(m, 0, move(m, 'k'), 1, { blocked: true, counter: false });
    expect(t0(m)).toMatchObject({ landed: 3, head: 1, body: 1, leg: 1 });
    expect(m.rounds[0].tally[1].landed).toBe(0);
  });

  test('takedown: versuch und gelungen', () => {
    const ok = createMatch('bjj', 'boxing', 1);
    place(ok, 500, 590);
    ok.rng.seed = seedWhere(true);
    run(ok, 40, tap({ grab: true }, { down: true }));
    expect(t0(ok)).toMatchObject({ tdTry: 1, td: 1 });
    const no = createMatch('bjj', 'boxing', 1);
    place(no, 500, 590);
    no.rng.seed = seedWhere(false);
    run(no, 30, tap({ grab: true }, { down: true }), (t) => (t === 10 ? intent({}, { block: true }) : IDLE));
    expect(t0(no)).toMatchObject({ tdTry: 1, td: 0 });
  });

  test('ein bodenschlag zählt als geworfen', () => {
    const m = createMatch('boxing', 'bjj', 1);
    m.fighters[0].x = 640;
    m.fighters[1].x = 640;
    enterGround(m, 0, 'mount', 1);
    run(m, 25);
    const before = t0(m).thrown;
    run(m, 1, tap({ heavy: true }));
    expect(t0(m).thrown).toBe(before + 1);
  });

  test('zählt in die laufende runde, nach dem ende in die letzte', () => {
    const m = createMatch('kickboxing', 'boxing', 1);
    m.round = 2;
    applyHit(m, 0, move(m, 'j'), 1, { blocked: false, counter: false });
    expect(m.rounds[1].tally[0].landed).toBe(1);
    m.round = m.config.rounds + 1;
    countTakedown(m, 1, true);
    expect(m.rounds[m.config.rounds - 1].tally[1].td).toBe(1);
  });

  test('gesamt summiert alle runden', () => {
    const m = createMatch('kickboxing', 'boxing', 1);
    applyHit(m, 0, move(m, 'j'), 1, { blocked: false, counter: false });
    m.round = 3;
    applyHit(m, 0, move(m, 'downL'), 1, { blocked: false, counter: false });
    countTakedown(m, 0, false);
    expect(fightTally(m, 0)).toEqual({ ...emptyTally(), landed: 2, head: 1, leg: 1, tdTry: 1 });
    expect(fightTally(m, 1)).toEqual(emptyTally());
  });
});

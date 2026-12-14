import { describe, expect, test } from 'vitest';
import { fightSetupData } from '../src/career/night';
import { opponentById } from '../src/career/roster';
import { createCareer } from '../src/career/state';
import { offerLimit } from '../src/career/weight';
import { createProfile, defaultAppearance } from '../src/progress/profile';
import type { FighterProfile } from '../src/progress/types';
import { applyHit } from '../src/sim/damage';
import { powerMult, regenStamina, spendStamina } from '../src/sim/fighter';
import { createMatchFromDefs } from '../src/sim/match';
import { STYLES } from '../src/sim/styles';
import type { WeighIn as WeighInLike } from '../src/career/state';
import type { StyleDef } from '../src/sim/types';

const boxer = (extra: Partial<StyleDef> = {}): StyleDef => ({ ...STYLES.boxing, ...extra });

describe('gewicht im kampf', () => {
  test('ausgezehrt: mehr luft weg, langsamer erholt, mehr betäubt', () => {
    const m = createMatchFromDefs(boxer(), boxer({ drained: 1 }), 1);
    const [a, b] = m.fighters;
    spendStamina(a, 20);
    spendStamina(b, 20);
    expect(100 - b.stamina).toBeCloseTo((100 - a.stamina) * 1.25);
    a.stamina = b.stamina = 50;
    regenStamina(a);
    regenStamina(b);
    expect(b.stamina - 50).toBeCloseTo((a.stamina - 50) * 0.8);
    // gleicher Treffer: der Ausgezehrte wird mehr betäubt
    applyHit(m, 1, STYLES.boxing.moves.k, 1, { blocked: false, counter: false });
    applyHit(m, 0, STYLES.boxing.moves.k, 1, { blocked: false, counter: false });
    expect(b.daze).toBeCloseTo(a.daze * 1.35);
  });

  test('schwerer schlägt härter, höchstens 6 %', () => {
    const m = createMatchFromDefs(boxer({ weightEdge: 0.04 }), boxer({ weightEdge: -0.04 }), 1);
    const [a, b] = m.fighters;
    const plain = createMatchFromDefs(boxer(), boxer(), 1).fighters[0];
    expect(powerMult(a)).toBeCloseTo(powerMult(plain) * 1.04);
    expect(powerMult(b)).toBeCloseTo(powerMult(plain) * 0.96);
  });

  test('ohne felder bleibt alles wie bisher', () => {
    const m = createMatchFromDefs(boxer(), boxer({ drained: 0, weightEdge: 0 }), 1);
    const [a, b] = m.fighters;
    spendStamina(a, 20);
    spendStamina(b, 20);
    expect(a.stamina).toBe(b.stamina);
    expect(powerMult(a)).toBe(powerMult(b));
  });
});

function booked(id: string, w: Partial<WeighInLike>): FighterProfile {
  const p = createProfile('Kim', 'boxing', defaultAppearance('boxing'), 'k1');
  p.career = createCareer(1);
  p.career.day = 5;
  p.career.energy = 100;
  const limit = offerLimit(p, id);
  p.career.booked = {
    opponent: id, mainEvent: false, underdog: false, rival: !!opponentById(id)?.rival, rematch: false, limit,
    weighIn: { me: limit, opp: limit, limit, drained: 0, oppDrained: 0, over: 0, oppOver: 0, verdict: 'made', ...w },
  };
  return p;
}

describe('kampfdaten aus dem wiegen', () => {
  test('ausgezehrt und gewichtsvorteil wandern in beide stile', () => {
    const p = booked('doyle', { drained: 0.4, oppDrained: 1 });
    p.career.weight = 76;
    const d = fightSetupData(p, p.career.booked!);
    expect(d.p1Drained).toBe(0.4);
    expect(d.p2.drained).toBe(1);
    // Doyle wiegt 86, du 76: 10 kg → gedeckelt bei 6 %
    expect(d.weightEdge).toBeCloseTo(-0.06);
    expect(d.p2.weightEdge).toBeCloseTo(0.06);
    const q = booked('herrera', {});
    q.career.weight = 76;
    expect(fightSetupData(q, q.career.booked!).weightEdge).toBeCloseTo(0.02);
  });

  test('vorteil: du startest mit 15 weniger; verfehlt der gegner, er', () => {
    const p = booked('herrera', { verdict: 'penalty', over: 1.2 });
    expect(fightSetupData(p, p.career.booked!).stamina).toBe(85);
    expect(fightSetupData(p, p.career.booked!).p2Stamina).toBe(100);
    const q = booked('herrera', { oppOver: 0.8 });
    expect(fightSetupData(q, q.career.booked!).stamina).toBe(100);
    expect(fightSetupData(q, q.career.booked!).p2Stamina).toBe(85);
  });

  test('ohne wiegen keine folgen', () => {
    const p = booked('herrera', {});
    delete p.career.booked!.weighIn;
    p.career.weight = 74;
    const d = fightSetupData(p, p.career.booked!);
    expect(d.p1Drained).toBe(0);
    expect(d.p2.drained ?? 0).toBe(0);
    expect(d.p2Stamina).toBe(100);
    expect(d.weightEdge).toBe(0);
  });
});

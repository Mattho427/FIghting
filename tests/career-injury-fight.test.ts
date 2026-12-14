import { describe, expect, test } from 'vitest';
import { injure, residual } from '../src/career/injury';
import { fightSetupData } from '../src/career/night';
import { createCareer } from '../src/career/state';
import { acceptOffer, beginDay } from '../src/career/week';
import { createProfile, defaultAppearance } from '../src/progress/profile';
import type { FighterProfile } from '../src/progress/types';
import { applyHit } from '../src/sim/damage';
import { powerMult } from '../src/sim/fighter';
import { createMatchFromDefs } from '../src/sim/match';
import { STYLES } from '../src/sim/styles';
import type { StyleDef } from '../src/sim/types';
import { FightScreen } from '../src/ui/screens';

const boxer = (extra: Partial<StyleDef> = {}): StyleDef => ({ ...STYLES.boxing, ...extra });

function bookedFighter(): FighterProfile {
  const p = createProfile('Kim', 'boxing', defaultAppearance('boxing'), 'k1');
  p.career = createCareer(1);
  beginDay(p);
  acceptOffer(p, 0);
  return p;
}

describe('verletzungen im kampf', () => {
  test('kopf: mehr betäubt; arm: weniger kraft', () => {
    const m = createMatchFromDefs(boxer(), boxer({ concussion: 0.5, armHurt: 0.5 }), 1);
    const [a, b] = m.fighters;
    applyHit(m, 1, STYLES.boxing.moves.k, 1, { blocked: false, counter: false });
    applyHit(m, 0, STYLES.boxing.moves.k, 1, { blocked: false, counter: false });
    expect(b.daze).toBeCloseTo(a.daze * 1.3);
    const plain = createMatchFromDefs(boxer(), boxer(), 1).fighters[1];
    expect(powerMult(b)).toBeCloseTo(powerMult(plain) * (1 - 0.15 * 0.5));
  });

  test('gesund: keine startwerte, keine stilwerte', () => {
    const p = bookedFighter();
    const d = fightSetupData(p, p.career.booked!);
    expect(d.p1Wear).toEqual({ cut: 0, body: 0, leg: 0 });
    expect(d.concussion).toBe(0);
    expect(d.armHurt).toBe(0);
  });

  test('startwerte aus dem rest: cut 60·r, rippen 70·r, bein 70·r, kopf r, arm r', () => {
    const p = bookedFighter();
    const c = p.career;
    for (const k of ['cut', 'ribs', 'leg', 'head', 'arm'] as const) injure(c, k, 0.8);
    c.day = 3;
    const r = (k: string) => residual(c.injuries.find((i) => i.kind === k)!, 3);
    const d = fightSetupData(p, c.booked!);
    expect(d.p1Wear.cut).toBeCloseTo(60 * r('cut'), 5);
    expect(d.p1Wear.body).toBeCloseTo(70 * r('ribs'), 5);
    expect(d.p1Wear.leg).toBeCloseTo(70 * r('leg'), 5);
    expect(d.concussion).toBeCloseTo(r('head'), 5);
    expect(d.armHurt).toBeCloseTo(r('arm'), 5);
  });

  test('spritze: rippen, bein, arm nur zu 30 %, cut und kopf voll', () => {
    const p = bookedFighter();
    const c = p.career;
    for (const k of ['cut', 'ribs', 'leg', 'head', 'arm'] as const) injure(c, k, 0.8);
    const before = fightSetupData(p, c.booked!);
    c.booked!.numbed = true;
    const after = fightSetupData(p, c.booked!);
    expect(after.p1Wear.body).toBeCloseTo(before.p1Wear.body * 0.3, 5);
    expect(after.p1Wear.leg).toBeCloseTo(before.p1Wear.leg * 0.3, 5);
    expect(after.armHurt).toBeCloseTo(before.armHurt * 0.3, 5);
    expect(after.p1Wear.cut).toBe(before.p1Wear.cut);
    expect(after.concussion).toBe(before.concussion);
  });

  test('der kampf startet mit den werten', () => {
    const f = new FightScreen({
      p1: boxer(), p2: boxer(), seed: 1, names: ['A', 'B'], mode: 'career', p1Wear: { cut: 30, body: 40, leg: 20 }, onEnd: () => null as never,
    });
    expect(f.match.fighters[0]).toMatchObject({ cut: 30, body: 40, leg: 20 });
    expect(f.match.fighters[1]).toMatchObject({ cut: 0, body: 0, leg: 0 });
  });
});

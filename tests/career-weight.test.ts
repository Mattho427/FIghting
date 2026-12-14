import { describe, expect, test } from 'vitest';
import { ROSTER, opponentById } from '../src/career/roster';
import { createCareer } from '../src/career/state';
import { ENERGY_COST, acceptOffer, beginDay, sleep, train } from '../src/career/week';
import { SAUNA_ENERGY, SAUNA_WATER, naturalWeight, offerLimit, sauna, scaleWeight } from '../src/career/weight';
import { trainFitness } from '../src/fitness/train';
import { createProfile, defaultAppearance } from '../src/progress/profile';
import type { FighterProfile } from '../src/progress/types';
import { repairProfile } from '../src/save/store';

function fresh(seed = 1): FighterProfile {
  const p = createProfile('Kim', 'boxing', defaultAppearance('boxing'), 'k1');
  p.career = createCareer(seed);
  return p;
}

describe('gewicht über die woche', () => {
  test('natürliches gewicht wächst mit muskeln', () => {
    const p = fresh();
    expect(naturalWeight(p)).toBe(75);
    p.fitness.muscle = 40;
    expect(naturalWeight(p)).toBe(79);
    expect(p.career.weight).toBe(75);
    expect(p.career.water).toBe(0);
    expect(p.career.diet).toBe(false);
    expect(scaleWeight(p.career)).toBe(75);
    // jeder Gegner hat ein Gewicht zwischen 66 und 90
    for (const o of ROSTER) {
      expect(o.weight).toBeGreaterThanOrEqual(66);
      expect(o.weight).toBeLessThanOrEqual(90);
    }
  });

  test('knapp essen nimmt ab und begrenzt die energie', () => {
    const p = fresh();
    p.career.diet = true;
    sleep(p);
    expect(p.career.weight).toBeCloseTo(74.65);
    expect(p.career.energy).toBe(85);
    sleep(p);
    expect(p.career.weight).toBeCloseTo(74.3);
  });

  test('normal essen geht zum natürlichen gewicht zurück', () => {
    const p = fresh();
    p.career.weight = 73;
    sleep(p);
    expect(p.career.weight).toBeCloseTo(73.3);
    expect(p.career.energy).toBe(100);
    p.career.weight = 76;
    sleep(p);
    expect(p.career.weight).toBeCloseTo(75.85);
    p.career.weight = 74.9;
    sleep(p);
    expect(p.career.weight).toBeCloseTo(75);
  });

  test('training und sauna schwitzen wasser, nachts kommt es zurück', () => {
    const p = fresh();
    train(p, 'boxing', 'drill', 1);
    expect(p.career.water).toBeCloseTo(0.3);
    trainFitness(p, 'run', 1);
    expect(p.career.water).toBeCloseTo(0.6);
    const e = p.career.energy;
    const units = Object.values(p.career.blocks).map((b) => b.units);
    sauna(p);
    expect(p.career.water).toBeCloseTo(0.6 + SAUNA_WATER);
    expect(p.career.energy).toBe(e - SAUNA_ENERGY);
    expect(Object.values(p.career.blocks).map((b) => b.units)).toEqual(units);
    expect(scaleWeight(p.career)).toBeCloseTo(75 - 2.1);
    sleep(p);
    expect(p.career.water).toBeCloseTo(2.1 * 0.25, 1);
  });

  test('wasser höchstens 5', () => {
    const p = fresh();
    for (let i = 0; i < 6; i++) sauna(p);
    expect(p.career.water).toBe(5);
    expect(ENERGY_COST.drill).toBe(30);
  });

  test('angebot nennt ein limit im rahmen', () => {
    const p = fresh();
    for (const o of ROSTER) {
      const lim = offerLimit(p, o.id);
      expect(lim).toBeGreaterThanOrEqual(75 - 4);
      expect(lim).toBeLessThanOrEqual(75 + 3);
      expect(lim * 2).toBe(Math.round(lim * 2));
    }
    // gleich schwer: 2 kg runter
    const same = ROSTER.find((o) => o.weight === 76)!;
    expect(offerLimit(p, same.id)).toBe(73.5);
    beginDay(p);
    for (const o of p.career.offers) expect(o.limit).toBe(offerLimit(p, o.opponent));
    acceptOffer(p, 0);
    expect(p.career.booked!.limit).toBe(offerLimit(p, p.career.booked!.opponent));
    expect(opponentById(p.career.booked!.opponent)).toBeDefined();
  });

  test('alter spielstand bekommt gewicht und limit', () => {
    const p = fresh();
    p.fitness.muscle = 30;
    beginDay(p);
    acceptOffer(p, 0);
    const raw = JSON.parse(JSON.stringify(p));
    delete raw.career.weight;
    delete raw.career.water;
    delete raw.career.diet;
    delete raw.career.booked.limit;
    const back = repairProfile(raw);
    expect(back!.career.weight).toBe(78);
    expect(back!.career.water).toBe(0);
    expect(back!.career.diet).toBe(false);
    expect(back!.career.booked!.limit).toBe(offerLimit(back!, back!.career.booked!.opponent));
  });
});

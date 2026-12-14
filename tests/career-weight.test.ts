import { describe, expect, test } from 'vitest';
import { ROSTER, opponentById } from '../src/career/roster';
import { createCareer } from '../src/career/state';
import { ENERGY_COST, acceptOffer, beginDay, sleep, train } from '../src/career/week';
import { SAUNA_ENERGY, SAUNA_WATER, naturalWeight, nightWeight, offerLimit, sauna, scaleWeight, weighIn } from '../src/career/weight';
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

/** Kampf gegen `id` am Freitag zugesagt, Waage zeigt `kg`. */
function bookedFriday(id: string, kg: number, seed = 1): FighterProfile {
  const p = fresh(seed);
  p.career.day = 4;
  p.career.booked = { opponent: id, mainEvent: false, underdog: false, rival: !!opponentById(id)?.rival, rematch: false, limit: offerLimit(p, id) };
  p.career.weight = kg;
  return p;
}

describe('wiegen', () => {
  test('limit gemacht (bis 0,5 kg drüber drückt der veranstalter ein auge zu)', () => {
    const p = bookedFriday('herrera', 72.5 + 0.4);
    const r = p.career.respect;
    const w = weighIn(p)!;
    expect(w.verdict).toBe('made');
    expect(w.me).toBeCloseTo(72.9);
    expect(w.over).toBeCloseTo(0.4);
    expect(p.career.booked!.weighIn).toEqual(w);
    expect(p.career.respect).toBe(r);
  });

  test('bis 2 kg zu schwer: vorteil für den gegner, −3 respekt', () => {
    const p = bookedFriday('herrera', 74);
    p.career.respect = 10;
    const w = weighIn(p)!;
    expect(w.verdict).toBe('penalty');
    expect(p.career.respect).toBe(7);
    expect(p.career.booked).not.toBeNull();
  });

  test('mehr als 2 kg: gegner sagt ab, der rivale nie', () => {
    const p = bookedFriday('herrera', 75);
    p.career.respect = 10;
    p.career.fame = 10;
    const w = weighIn(p)!;
    expect(w.verdict).toBe('off');
    expect(p.career.booked).toBeNull();
    expect(p.career.respect).toBe(5);
    expect(p.career.fame).toBe(8);
    const rival = bookedFriday('kowalski', 77);
    expect(weighIn(rival)!.verdict).toBe('penalty');
    expect(rival.career.booked).not.toBeNull();
  });

  test('ausgezehrt nach viel wasser', () => {
    const p = bookedFriday('herrera', 74);
    p.career.water = 1;
    expect(weighIn(p)!.drained).toBe(0);
    const q = bookedFriday('herrera', 76);
    q.career.water = 4;
    expect(weighIn(q)!.drained).toBeCloseTo(1);
    const h = bookedFriday('herrera', 74.5);
    h.career.water = 2.5;
    expect(weighIn(h)!.drained).toBeCloseTo(0.5);
  });

  test('gegner kochen ab und verfehlen manchmal (fest aus dem samen)', () => {
    // Doyle (86 kg) muss auf 78: viel Wasser, ausgezehrt
    const doyle = weighIn(bookedFriday('doyle', 78))!;
    expect(doyle.oppDrained).toBeCloseTo(1);
    // Brandauer (77 kg) auf 74: 3 kg runter
    const bra = weighIn(bookedFriday('brandauer', 74))!;
    expect(bra.oppDrained).toBeCloseTo((3 - 1) / 3, 2);
    // Moraes (66 kg) liegt unter dem Limit: nichts abzukochen
    const mor = weighIn(bookedFriday('moraes', 71))!;
    expect(mor.oppDrained).toBe(0);
    expect(mor.opp).toBe(66);
    expect(mor.oppOver).toBe(0);
    // gleicher Samen → gleiches Ergebnis; über viele Samen verfehlt Doyle manchmal
    expect(weighIn(bookedFriday('doyle', 78, 9))).toEqual(weighIn(bookedFriday('doyle', 78, 9)));
    let misses = 0;
    for (let s = 1; s <= 200; s++) {
      const w = weighIn(bookedFriday('doyle', 78, s))!;
      if (w.oppOver > 0) {
        misses++;
        expect(w.oppOver).toBeGreaterThanOrEqual(0.6);
        expect(w.oppOver).toBeLessThanOrEqual(1.8);
        expect(w.opp).toBeCloseTo(w.limit + w.oppOver);
      }
    }
    // 0.05 + 0.04 · (8 − 3) = 25 %
    expect(misses).toBeGreaterThan(25);
    expect(misses).toBeLessThan(80);
  });

  test('verfehlt der gegner, gibt es +2 respekt', () => {
    for (let s = 1; s <= 200; s++) {
      const p = bookedFriday('doyle', 78, s);
      p.career.respect = 10;
      const w = weighIn(p)!;
      if (w.oppOver > 0) {
        expect(p.career.respect).toBe(12);
        return;
      }
    }
    throw new Error('kein Verfehlen gefunden');
  });

  test('zweites wiegen ändert nichts', () => {
    const p = bookedFriday('herrera', 74);
    p.career.respect = 10;
    const w = weighIn(p)!;
    expect(weighIn(p)).toEqual(w);
    expect(p.career.respect).toBe(7);
    // ohne Kampf oder nicht am Freitag: kein Wiegen
    const none = fresh();
    none.career.day = 4;
    expect(weighIn(none)).toBeNull();
    const tue = bookedFriday('herrera', 74);
    tue.career.day = 1;
    expect(weighIn(tue)).toBeNull();
  });

  test('ohne wiegen wiegt der freitag-schlaf mit den abendzahlen, danach ist das wasser zurück', () => {
    const p = bookedFriday('herrera', 74.5);
    p.career.water = 2;
    sleep(p);
    const w = p.career.booked!.weighIn!;
    expect(w.me).toBeCloseTo(72.5);
    expect(w.verdict).toBe('made');
    expect(p.career.water).toBe(0);
    expect(p.career.news.join(' ')).toContain('Wiegen');
    // gewogen und geschlafen: Wasser auch zurück
    const q = bookedFriday('herrera', 74.5);
    q.career.water = 2;
    weighIn(q);
    sleep(q);
    expect(q.career.water).toBe(0);
  });

  test('abgesagter kampf zählt nicht als nicht erschienen', () => {
    const p = bookedFriday('herrera', 76);
    p.career.respect = 20;
    weighIn(p);
    expect(p.career.respect).toBe(15);
    sleep(p); // Freitag → Samstag
    sleep(p); // Samstag → Sonntag: Kampfabend ohne dich
    expect(p.career.respect).toBe(15);
    expect(p.career.news.join(' ')).not.toContain('nicht erschienen');
    expect(p.career.record).toEqual({ wins: 0, losses: 0, draws: 0 });
  });

  test('am freitag zugesagt kann man noch wiegen', () => {
    const p = fresh();
    p.career.day = 4;
    beginDay(p);
    expect(p.career.offers.length).toBeGreaterThan(0);
    acceptOffer(p, 0);
    expect(weighIn(p)).not.toBeNull();
  });
});

test('knapp essen hat einen boden: höchstens 8 kg unter dem natürlichen gewicht', () => {
  const p = fresh();
  p.career.diet = true;
  for (let i = 0; i < 60; i++) nightWeight(p);
  expect(p.career.weight).toBeCloseTo(naturalWeight(p) - 8, 2);
});

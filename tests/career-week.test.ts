import { expect, test } from 'vitest';
import { ROSTER, RIVAL_ID, opponentById } from '../src/career/roster';
import { FIGHT_DAY, PLAYER, createCareer, placeOf } from '../src/career/state';
import { ENERGY_COST, acceptOffer, beginDay, declineOffer, energyFactor, sleep, train } from '../src/career/week';
import { createProfile, defaultAppearance } from '../src/progress/profile';
import type { FighterProfile } from '../src/progress/types';

function fresh(seed = 1): FighterProfile {
  const p = createProfile('Kim', 'boxing', defaultAppearance('boxing'), 'k1');
  p.career = createCareer(seed);
  return p;
}

/** Setzt dich auf einen Platz (1-basiert). */
function putAt(p: FighterProfile, place: number): void {
  const l = p.career.ladder.filter((id) => id !== PLAYER);
  l.splice(place - 1, 0, PLAYER);
  p.career.ladder = l;
}

test('neue karriere: montag woche 1, platz 13, energie 100, bekanntheit und respekt 0', () => {
  const c = createCareer(5);
  expect(c.day).toBe(0);
  expect(placeOf(c, PLAYER)).toBe(13);
  expect(c.ladder).toHaveLength(13);
  expect(c.ladder.slice(0, 12)).toEqual(ROSTER.map((o) => o.id));
  expect(c.energy).toBe(100);
  expect(c.fame).toBe(0);
  expect(c.respect).toBe(0);
  expect(c.booked).toBeNull();
});

test('energie: übung kostet 30, unter 30 halber ertrag, bei 0 ein viertel, nie negativ', () => {
  const p = fresh();
  expect(ENERGY_COST).toEqual({ drill: 30, sparring: 40, quick: 15, trainingFight: 20 });
  expect(energyFactor(30)).toBe(1);
  expect(energyFactor(29)).toBe(0.5);
  expect(energyFactor(0)).toBe(0.25);
  const results = [1, 2, 3, 4, 5].map(() => train(p, 'boxing', 'drill', 1));
  expect(results.map((r) => r.factor)).toEqual([1, 1, 1, 0.5, 0.25]);
  expect(p.career.energy).toBe(0);
  expect(results[4].xp).toBe(Math.round(results[0].xp * 0.25));
});

test('schnelltraining kostet 15 energie, gesperrtes schnelltraining kostet nichts', () => {
  const p = fresh();
  train(p, 'boxing', 'quick', 1, 'power');
  expect(p.career.energy).toBe(85);
  const r = train(p, 'boxing', 'quick', 1, 'power');
  expect(r.xp).toBe(0);
  expect(p.career.energy).toBe(85);
});

test('schlafen füllt auf 100, erholung begrenzt', () => {
  const p = fresh();
  p.career.energy = 3;
  p.career.recovery = [50, 50];
  sleep(p);
  expect(p.career.energy).toBe(50);
  sleep(p);
  expect(p.career.energy).toBe(50);
  sleep(p);
  expect(p.career.energy).toBe(100);
  expect(p.career.day).toBe(3);
});

test('montag: ein angebot innerhalb der reichweite, ab bekanntheit 30 zwei verschiedene', () => {
  const p = fresh();
  beginDay(p);
  expect(p.career.offers).toHaveLength(1);
  const place = placeOf(p.career, p.career.offers[0].opponent);
  expect(place).toBeGreaterThanOrEqual(11);
  for (let s = 1; s <= 10; s++) {
    const q = fresh(s);
    q.career.fame = 30;
    beginDay(q);
    expect(q.career.offers).toHaveLength(2);
    expect(q.career.offers[0].opponent).not.toBe(q.career.offers[1].opponent);
    for (const o of q.career.offers) expect(placeOf(q.career, o.opponent)).toBeGreaterThanOrEqual(10);
  }
});

test('angebot respektiert respekt-schwelle für platz 1–3', () => {
  const seen = new Set<number>();
  for (let s = 1; s <= 40; s++) {
    const p = fresh(s);
    putAt(p, 4);
    p.career.fame = 60;
    p.career.respect = 39;
    beginDay(p);
    for (const o of p.career.offers) expect(placeOf(p.career, o.opponent)).toBeGreaterThan(3);
    const q = fresh(s);
    putAt(q, 4);
    q.career.fame = 60;
    q.career.respect = 70;
    beginDay(q);
    for (const o of q.career.offers) seen.add(placeOf(q.career, o.opponent));
  }
  expect(seen.has(1)).toBe(true);
});

test('revanche gesperrt: erst nach 14 tagen und 3 einheiten', () => {
  const p = fresh();
  const c = p.career;
  c.blocks = { brandauer: { untilDay: 14, units: 0 }, [RIVAL_ID]: { untilDay: 14, units: 0 } };
  c.met = { brandauer: { wins: 0, losses: 1 } };
  beginDay(p);
  expect(c.offers).toHaveLength(0);
  c.day = 14;
  c.offersWeek = -1;
  c.blocks.brandauer.units = 2;
  c.blocks[RIVAL_ID].units = 2;
  beginDay(p);
  expect(c.offers).toHaveLength(0);
  for (let i = 0; i < 3; i++) train(p, 'boxing', 'drill', 0.5);
  c.offersWeek = -1;
  beginDay(p);
  expect(c.offers).toHaveLength(1);
  const o = c.offers[0];
  if (o.opponent === 'brandauer') expect(o.rematch).toBe(true);
});

test('zusage als außenseiter +2 respekt, absage als außenseiter −3', () => {
  const p = fresh();
  beginDay(p);
  expect(p.career.offers[0].underdog).toBe(true);
  acceptOffer(p, 0);
  expect(p.career.booked?.opponent).toBeDefined();
  expect(p.career.offers).toHaveLength(0);
  expect(p.career.respect).toBe(2);
  const q = fresh();
  q.career.respect = 10;
  beginDay(q);
  declineOffer(q, 0);
  expect(q.career.respect).toBe(7);
  expect(q.career.offers).toHaveLength(0);
});

test('keine kandidaten: keine angebote, news sagt es', () => {
  const p = fresh();
  for (const o of ROSTER) p.career.blocks[o.id] = { untilDay: 99, units: 0 };
  beginDay(p);
  expect(p.career.offers).toHaveLength(0);
  expect(p.career.news.join(' ')).toMatch(/nichts für dich/);
});

test('platz 1: angebote kommen von unten, kein absturz', () => {
  const p = fresh();
  putAt(p, 1);
  beginDay(p);
  expect(p.career.offers.length).toBe(1);
  expect(placeOf(p.career, p.career.offers[0].opponent)).toBeGreaterThan(1);
});

test('zwei wochen ohne kampf kosten 3 bekanntheit je woche', () => {
  const p = fresh();
  p.career.fame = 20;
  for (let i = 0; i < 14; i++) sleep(p);
  expect(p.career.fame).toBe(17);
  for (let i = 0; i < 7; i++) sleep(p);
  expect(p.career.fame).toBe(14);
});

test('samstag schlafen ohne zu kämpfen zählt als absage, nacht wird genau einmal ausgewertet', () => {
  const p = fresh();
  beginDay(p);
  acceptOffer(p, 0);
  p.career.respect = 10;
  // macht das Limit (Etappe 17), damit hier nur das Nicht-Erscheinen zählt
  p.career.diet = true;
  p.career.weight = p.career.booked!.limit;
  for (let i = 0; i < FIGHT_DAY; i++) sleep(p);
  expect(p.career.day).toBe(FIGHT_DAY);
  expect(p.career.booked).not.toBeNull();
  sleep(p);
  expect(p.career.booked).toBeNull();
  expect(p.career.nightDoneWeek).toBe(0);
  expect(p.career.respect).toBe(7);
  expect(p.career.news.join(' ')).toMatch(/nicht erschienen/);
  const ladder = [...p.career.ladder];
  sleep(p);
  expect(p.career.ladder).toEqual(ladder);
});

test('ab samstag gibt es keine offenen angebote mehr', () => {
  const p = fresh();
  beginDay(p);
  for (let i = 0; i < FIGHT_DAY; i++) sleep(p);
  expect(p.career.offers).toHaveLength(0);
  expect(() => acceptOffer(p, 0)).not.toThrow();
  expect(p.career.booked).toBeNull();
});

test('deterministisch: gleicher samen, gleiche woche, gleiche angebote', () => {
  const a = fresh(77);
  const b = fresh(77);
  a.career.fame = b.career.fame = 40;
  beginDay(a);
  beginDay(b);
  expect(a.career.offers).toEqual(b.career.offers);
  expect(opponentById(a.career.offers[0].opponent)).toBeDefined();
});

test('revanche-einheiten zählen nur mit genug energie (ab 30)', () => {
  const p = fresh();
  const c = p.career;
  c.blocks = { brandauer: { untilDay: 14, units: 0 } };
  c.energy = 10;
  train(p, 'boxing', 'drill', 0.5);
  expect(c.blocks.brandauer.units).toBe(0);
  c.energy = 30;
  train(p, 'boxing', 'drill', 0.5);
  expect(c.blocks.brandauer.units).toBe(1);
});

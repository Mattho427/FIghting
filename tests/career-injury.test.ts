import { describe, expect, test } from 'vitest';
import {
  adviceDays, afterNumbed, canNumb, daysLeft, hardTraining, healNight, injure, injuriesFromFight, injuryLine, numb, residual,
} from '../src/career/injury';
import { ABANDONED, applyFight, type FightOutcome } from '../src/career/night';
import { createCareer, repairCareer } from '../src/career/state';
import { acceptOffer, beginDay, sleep, train } from '../src/career/week';
import { createProfile, defaultAppearance } from '../src/progress/profile';
import type { FighterProfile } from '../src/progress/types';

function fresh(seed = 1): FighterProfile {
  const p = createProfile('Kim', 'boxing', defaultAppearance('boxing'), 'k1');
  p.career = createCareer(seed);
  return p;
}

const wear = (w: Partial<NonNullable<FightOutcome['wear']>>) => ({ cut: 0, body: 0, leg: 0, knockdowns: 0, sub: null, ...w });
const out = (winner: FightOutcome['winner'], method: FightOutcome['method'], w: Partial<NonNullable<FightOutcome['wear']>>): FightOutcome =>
  ({ winner, method, share: 0.5, wear: wear(w) });

describe('verletzungen entstehen', () => {
  test('cut ab 20, schwere cut/100', () => {
    const c = createCareer(1);
    expect(injuriesFromFight(c, out('player', 'Entscheidung', { cut: 19 }))).toEqual([]);
    expect(injuriesFromFight(c, out('player', 'Entscheidung', { cut: 50 }))).toEqual(['cut']);
    expect(c.injuries[0]).toMatchObject({ kind: 'cut', sev: 0.5, since: 0, heal: 7 });
  });

  test('rippen auch nach einem sieg, bein, mit den schwellen der spec', () => {
    const c = createCareer(1);
    expect(injuriesFromFight(c, out('player', 'KO', { body: 80, leg: 39 }))).toEqual(['ribs']);
    expect(c.injuries[0].sev).toBeCloseTo(50 / 70, 3);
    expect(c.injuries[0].heal).toBe(Math.ceil(21 * (50 / 70)));
    expect(injuriesFromFight(c, out(null, 'Unentschieden', { leg: 100 }))).toEqual(['leg']);
    expect(c.injuries.find((i) => i.kind === 'leg')).toMatchObject({ sev: 1, heal: 14 });
  });

  test('kopf: niederlage durch ko, oder zwei niederschläge', () => {
    const c = createCareer(1);
    injuriesFromFight(c, out('opponent', 'KO', { knockdowns: 2 }));
    expect(c.injuries[0]).toMatchObject({ kind: 'head' });
    expect(c.injuries[0].sev).toBeCloseTo(0.75, 5);
    const d = createCareer(1);
    injuriesFromFight(d, out('player', 'Entscheidung', { knockdowns: 2 }));
    expect(d.injuries[0].sev).toBeCloseTo(0.3, 5);
    const e = createCareer(1);
    expect(injuriesFromFight(e, out('player', 'Entscheidung', { knockdowns: 1 }))).toEqual([]);
  });

  test('arm nur bei armbar oder kimura verloren, würger verletzen nicht', () => {
    const c = createCareer(1);
    expect(injuriesFromFight(c, out('opponent', 'Submission', { sub: 'kimuraHalf' }))).toEqual(['arm']);
    expect(c.injuries[0].sev).toBeCloseTo(0.6, 5);
    expect(injuriesFromFight(createCareer(1), out('opponent', 'Submission', { sub: 'rnc' }))).toEqual([]);
    expect(injuriesFromFight(createCareer(1), out('opponent', 'Submission', { sub: 'triangle' }))).toEqual([]);
    expect(injuriesFromFight(createCareer(1), out('player', 'Submission', { sub: 'armbar' }))).toEqual([]);
  });

  test('abgebrochener kampf ohne endzustand verletzt nicht', () => {
    expect(injuriesFromFight(createCareer(1), ABANDONED)).toEqual([]);
  });

  test('applyFight trägt verletzungen ein und meldet sie', () => {
    const p = fresh();
    beginDay(p);
    acceptOffer(p, 0);
    p.career.day = 5;
    const rep = applyFight(p, out('player', 'Entscheidung', { cut: 40, body: 60 }));
    expect(rep.injuries.sort()).toEqual(['cut', 'ribs']);
    expect(p.career.injuries.length).toBe(2);
  });
});

describe('heilen', () => {
  test('rest fällt linear bis zum heiltag, verheilt verschwindet beim schlafen mit meldung', () => {
    const p = fresh();
    const c = p.career;
    injure(c, 'cut', 0.5); // heal 7
    expect(residual(c.injuries[0], 0)).toBeCloseTo(0.5, 5);
    expect(residual(c.injuries[0], 3.5)).toBeCloseTo(0.25, 5);
    expect(residual(c.injuries[0], 9)).toBe(0);
    expect(daysLeft(c.injuries[0], 2)).toBe(5);
    for (let d = 0; d < 6; d++) sleep(p);
    expect(c.injuries.length).toBe(1);
    sleep(p);
    expect(c.day).toBe(7);
    expect(c.injuries.length).toBe(0);
    expect(c.news.join(' ')).toMatch(/Cut über dem Auge ist verheilt/);
  });

  test('mindestens zwei tage', () => {
    const c = createCareer(1);
    injure(c, 'cut', 0.01);
    expect(c.injuries[0].heal).toBe(2);
  });

  test('wieder verletzt: max + halbes min, neu ab heute', () => {
    const c = createCareer(1);
    injure(c, 'ribs', 0.4);
    c.day = 3;
    const r0 = residual(c.injuries[0], 3);
    injure(c, 'ribs', 0.5);
    expect(c.injuries.length).toBe(1);
    expect(c.injuries[0].sev).toBeCloseTo(Math.min(1, 0.5 + 0.5 * r0), 5);
    expect(c.injuries[0].since).toBe(3);
  });

  test('healNight entfernt nur verheilte', () => {
    const c = createCareer(1);
    injure(c, 'cut', 0.1);
    injure(c, 'leg', 1);
    c.day = 2;
    expect(healNight(c)).toEqual(['cut']);
    expect(c.injuries.map((i) => i.kind)).toEqual(['leg']);
  });

  test('sparring mit verletzung: heilt einen tag später', () => {
    const p = fresh();
    injure(p.career, 'leg', 0.5);
    const h = p.career.injuries[0].heal;
    train(p, 'boxing', 'sparring', 0.8);
    expect(p.career.injuries[0].heal).toBe(h + 1);
    train(p, 'boxing', 'drill', 0.8);
    expect(p.career.injuries[0].heal).toBe(h + 1);
    hardTraining(p.career);
    expect(p.career.injuries[0].heal).toBe(h + 2);
  });
});

describe('der doc', () => {
  test('rat = längste restzeit, zeile für die morgenmeldung', () => {
    const c = createCareer(1);
    expect(adviceDays(c)).toBe(0);
    expect(injuryLine(c)).toBe('');
    injure(c, 'cut', 0.5);
    injure(c, 'ribs', 0.5);
    c.day = 1;
    expect(adviceDays(c)).toBe(Math.ceil(21 * 0.5) - 1);
    expect(injuryLine(c)).toBe('Verletzt: Cut (noch 6 Tage) · Rippen (noch 10 Tage)');
  });

  test('spritze nur mit gebuchtem kampf und rippen, bein oder arm, nur einmal', () => {
    const p = fresh();
    const c = p.career;
    injure(c, 'ribs', 0.6);
    expect(canNumb(c)).toBe(false); // kein Kampf
    beginDay(p);
    acceptOffer(p, 0);
    expect(canNumb(c)).toBe(true);
    numb(c);
    expect(c.booked!.numbed).toBe(true);
    expect(canNumb(c)).toBe(false);
    const q = fresh();
    injure(q.career, 'cut', 0.6);
    injure(q.career, 'head', 0.6);
    beginDay(q);
    acceptOffer(q, 0);
    expect(canNumb(q.career)).toBe(false);
  });

  test('nach dem kampf mit spritze wird die betäubte verletzung schlimmer, cut nicht', () => {
    const p = fresh();
    const c = p.career;
    injure(c, 'ribs', 0.4);
    injure(c, 'cut', 0.4);
    beginDay(p);
    acceptOffer(p, 0);
    numb(c);
    c.day = 5;
    const r = residual(c.injuries[0], 5);
    const rep = applyFight(p, out('player', 'Entscheidung', {}));
    const ribs = c.injuries.find((i) => i.kind === 'ribs')!;
    expect(ribs.sev).toBeCloseTo(Math.min(1, Math.max(r, 0.25) + 0.5 * Math.min(r, 0.25)), 5);
    expect(ribs.since).toBe(5);
    expect(c.injuries.find((i) => i.kind === 'cut')!.since).toBe(0);
    expect(rep.injuries).toContain('ribs');
    afterNumbed(c); // ohne gebuchten kampf: nichts
    expect(c.injuries.find((i) => i.kind === 'ribs')!.since).toBe(5);
  });
});

describe('speichern', () => {
  test('alter spielstand ohne verletzungen, kaputte einträge fallen weg, numbed bleibt', () => {
    expect(repairCareer({ day: 3 }, 1).injuries).toEqual([]);
    const c = repairCareer({
      day: 3,
      injuries: [
        { kind: 'ribs', sev: 0.5, since: 1, heal: 12 },
        { kind: 'zeh', sev: 0.5, since: 1, heal: 12 },
        { kind: 'leg', sev: 'x', since: 1, heal: 12 },
        { kind: 'cut', sev: 2, since: 1, heal: 5 },
        null,
      ],
      booked: { opponent: 'herrera', limit: 74, numbed: true },
    }, 1);
    expect(c.injuries).toEqual([{ kind: 'ribs', sev: 0.5, since: 1, heal: 12 }, { kind: 'cut', sev: 1, since: 1, heal: 5 }]);
    expect(c.booked!.numbed).toBe(true);
    expect(repairCareer({ booked: { opponent: 'herrera', limit: 74, numbed: 'ja' } }, 1).booked!.numbed).toBeUndefined();
  });
});

test('trainingskampf im underground mit verletzung: heilt einen tag später', async () => {
  const { createContext } = await import('../src/ui/context');
  const { UndergroundScreen } = await import('../src/ui/underground');
  const { FakeKeys, Marker, MemoryStore, key } = await import('./uikeys');
  const p = fresh();
  const ctx = createContext(new MemoryStore([p, null, null]), [p, null, null]);
  ctx.active = 0;
  injure(p.career, 'leg', 0.5);
  const h = p.career.injuries[0].heal;
  const s = key(new UndergroundScreen(ctx, () => new Marker('hub')), new FakeKeys(), 'Enter');
  expect(s.name).toBe('fight');
  expect(p.career.injuries[0].heal).toBe(h + 1);
});

test('outcomeOf: abgeklopft mit armbar steht im endzustand', async () => {
  const { createMatchFromDefs } = await import('../src/sim/match');
  const { STYLES } = await import('../src/sim/styles');
  const { outcomeOf } = await import('../src/career/night');
  const m = createMatchFromDefs(STYLES.boxing, STYLES.bjj, 3);
  m.fighters[0].body = 55;
  m.fighters[0].knockdowns = 1;
  m.submission = { id: 'armbarGuard', attacker: 1, progress: 100, ticks: 10, lastPress: [0, 0], lastQuality: [null, null] };
  m.result = { winner: 1, method: 'Submission', round: 2, timeTicks: 0, detail: 'Armbar' };
  expect(outcomeOf(m).wear).toEqual({ cut: 0, body: 55, leg: 0, knockdowns: 1, sub: 'armbarGuard' });
});

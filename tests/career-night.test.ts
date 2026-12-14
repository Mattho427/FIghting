import { expect, test } from 'vitest';
import { AiController } from '../src/ai/ai';
import { applyFight, fightSetupData, nightCard, opponentLine, outcomeOf, resolveNight, type FightOutcome } from '../src/career/night';
import { opponentReaction, opponentStrength, opponentStyle } from '../src/career/opponent';
import { RIVAL_ID, ROSTER, opponentById } from '../src/career/roster';
import { PLAYER, createCareer, placeOf, type Offer } from '../src/career/state';
import { sleep } from '../src/career/week';
import { buildStyle, createProfile, defaultAppearance } from '../src/progress/profile';
import type { FighterProfile } from '../src/progress/types';
import { createMatchFromDefs, stepMatch } from '../src/sim/match';
import { STYLES } from '../src/sim/styles';
import type { StyleDef } from '../src/sim/types';

function fresh(seed = 1): FighterProfile {
  const p = createProfile('Kim', 'boxing', defaultAppearance('boxing'), 'k1');
  p.career = createCareer(seed);
  return p;
}

function putAt(p: FighterProfile, place: number): void {
  const l = p.career.ladder.filter((id) => id !== PLAYER);
  l.splice(place - 1, 0, PLAYER);
  p.career.ladder = l;
}

function book(p: FighterProfile, id: string, extra: Partial<Offer> = {}): void {
  p.career.booked = { opponent: id, mainEvent: false, underdog: false, rival: !!opponentById(id)?.rival, rematch: false, limit: 75, ...extra };
  p.career.day = 5;
}

const WIN: FightOutcome = { winner: 'player', method: 'Entscheidung', share: 0.6 };
const LOSS: FightOutcome = { winner: 'opponent', method: 'Entscheidung', share: 0.3 };
const idAt = (p: FighterProfile, place: number) => p.career.ladder[place - 1];

test('sieg gegen besser platzierten: du nimmst seinen platz, er rutscht einen runter, +8 respekt', () => {
  const p = fresh();
  book(p, 'brandauer');
  const r = applyFight(p, WIN);
  expect(r.placeBefore).toBe(13);
  expect(r.placeAfter).toBe(11);
  expect(placeOf(p.career, PLAYER)).toBe(11);
  expect(placeOf(p.career, 'brandauer')).toBe(12);
  expect(r.respect).toBe(8);
  expect(p.career.respect).toBe(8);
  expect(p.career.record.wins).toBe(1);
  expect(p.career.booked).toBeNull();
  expect(p.career.lastFightWeek).toBe(0);
});

test('sieg gegen schlechter platzierten: kein platzgewinn, aber bekanntheit', () => {
  const p = fresh();
  putAt(p, 5);
  const opp = idAt(p, 8);
  book(p, opp);
  const r = applyFight(p, WIN);
  expect(r.placeAfter).toBe(5);
  expect(r.fame).toBe(6);
  expect(r.respect).toBe(0);
});

test('niederlage: zwei plätze zurück, nie unter 13, −4 bekanntheit, revanche-sperre', () => {
  const p = fresh();
  putAt(p, 10);
  p.career.fame = 10;
  const opp = idAt(p, 8);
  book(p, opp);
  const r = applyFight(p, LOSS);
  expect(r.placeAfter).toBe(12);
  expect(p.career.fame).toBe(6);
  expect(p.career.blocks[opp]).toEqual({ untilDay: 5 + 14, units: 0 });
  expect(p.career.met[opp]).toEqual({ wins: 0, losses: 1 });
  const q = fresh();
  book(q, RIVAL_ID);
  expect(applyFight(q, LOSS).placeAfter).toBe(13);
  expect(q.career.ladder).toHaveLength(13);
});

test('knappe punktniederlage gegen besseren (share 0.45) +3 respekt, klare (0.3) nicht', () => {
  const a = fresh();
  book(a, 'brandauer');
  expect(applyFight(a, { winner: 'opponent', method: 'Entscheidung', share: 0.45 }).respect).toBe(3);
  const b = fresh();
  book(b, 'brandauer');
  expect(applyFight(b, LOSS).respect).toBe(0);
  const c = fresh();
  book(c, 'brandauer');
  expect(applyFight(c, { winner: 'opponent', method: 'KO', share: 0.5 }).respect).toBe(0);
});

test('bekanntheit: abbruchsieg als außenseiter im hauptkampf +19, gegen rivalen +3 extra', () => {
  const p = fresh();
  book(p, 'brandauer', { underdog: true, mainEvent: true });
  expect(applyFight(p, { winner: 'player', method: 'KO', share: 0.5 }).fame).toBe(19);
  const q = fresh();
  book(q, RIVAL_ID, { underdog: true, mainEvent: true });
  expect(applyFight(q, { winner: 'player', method: 'Submission', share: 0.5 }).fame).toBe(22);
});

test('erholung: ko-niederlage zwei tage 50, entscheidung 70, schneller sieg 85', () => {
  const a = fresh();
  book(a, RIVAL_ID);
  applyFight(a, { winner: 'opponent', method: 'TKO', share: 0.2 });
  expect(a.career.recovery).toEqual([50, 50]);
  const b = fresh();
  book(b, RIVAL_ID);
  applyFight(b, WIN);
  expect(b.career.recovery).toEqual([70]);
  const c = fresh();
  book(c, RIVAL_ID);
  applyFight(c, { winner: 'player', method: 'KO', share: 0.7 });
  expect(c.career.recovery).toEqual([85]);
});

test('abbruch in der pause (result null) zählt als niederlage „Aufgegeben"', () => {
  const m = createMatchFromDefs(STYLES.boxing, STYLES.judo, 3);
  expect(outcomeOf(m)).toEqual({ winner: 'opponent', method: 'Aufgegeben', share: 0 });
  m.score = [[6, 4], [3, 3], [0, 0]];
  m.result = { winner: 0, method: 'Entscheidung', round: 3, timeTicks: 0, detail: '' };
  expect(outcomeOf(m)).toMatchObject({ winner: 'player', method: 'Entscheidung', share: 0.5625 });
  expect(outcomeOf(m).wear).toEqual({ cut: 0, body: 0, leg: 0, knockdowns: 0, sub: null });
  m.result = { winner: null, method: 'Unentschieden', round: 3, timeTicks: 0, detail: '' };
  expect(outcomeOf(m).winner).toBeNull();
});

test('karte: 3 hintergrundkämpfe, keiner mit dir oder deinem gegner, nacht nur einmal', () => {
  const p = fresh(9);
  book(p, 'brandauer');
  const card = nightCard(p);
  expect(card.bouts).toHaveLength(4);
  const own = card.bouts.filter((b) => b.a === PLAYER);
  expect(own).toEqual([{ a: PLAYER, b: 'brandauer' }]);
  for (const b of card.bouts.filter((x) => x.a !== PLAYER)) {
    expect([b.a, b.b]).not.toContain('brandauer');
    expect(Math.abs(placeOf(p.career, b.a) - placeOf(p.career, b.b))).toBeLessThanOrEqual(2);
  }
  expect(nightCard(p)).toEqual(card);
  const r = applyFight(p, WIN);
  expect(r.results).toHaveLength(3);
  for (const b of r.results) expect([b.a, b.b]).toContain(b.winner);
  expect(resolveNight(p)).toEqual([]);
  expect(p.career.nightDoneWeek).toBe(0);
});

test('ohne eigenen kampf: karte mit 3 kämpfen, hauptkampf ist das höchste paar', () => {
  const p = fresh(4);
  p.career.day = 5;
  const card = nightCard(p);
  expect(card.bouts).toHaveLength(3);
  const top = Math.min(...card.bouts.map((b) => Math.min(placeOf(p.career, b.a), placeOf(p.career, b.b))));
  expect(Math.min(placeOf(p.career, card.main.a), placeOf(p.career, card.main.b))).toBe(top);
});

test('rangliste lebt: nach 8 wochen ohne dich ist der rivale im mittel gestiegen', () => {
  let sum = 0;
  for (let s = 1; s <= 20; s++) {
    const p = fresh(s);
    for (let i = 0; i < 56; i++) sleep(p);
    expect(placeOf(p.career, PLAYER)).toBe(13);
    sum += placeOf(p.career, RIVAL_ID);
  }
  expect(sum / 20).toBeLessThan(11.5);
});

test('rivale meldet sich montags in der morgenmeldung, sonst nicht', () => {
  const p = fresh();
  for (let i = 0; i < 7; i++) sleep(p);
  expect(p.career.news.join(' ')).toMatch(/Kralle/);
  sleep(p);
  expect(p.career.news.join(' ')).not.toMatch(/Kralle/);
});

test('sprüche passen zur lage', () => {
  const p = fresh();
  const o = opponentById('brandauer')!;
  book(p, 'brandauer');
  expect(o.lines.pre.concat(o.lines.dismiss)).toContain(opponentLine(p, 'brandauer', 'before'));
  p.career.met.brandauer = { wins: 0, losses: 1 };
  expect(o.lines.rematch).toContain(opponentLine(p, 'brandauer', 'before'));
  delete p.career.met.brandauer;
  p.career.respect = 50;
  expect(o.lines.respect).toContain(opponentLine(p, 'brandauer', 'before'));
  expect(o.lines.win).toContain(opponentLine(p, 'brandauer', 'after', LOSS));
  expect(o.lines.loss).toContain(opponentLine(p, 'brandauer', 'after', WIN));
  const champ = ROSTER[0];
  p.career.respect = 0;
  expect(champ.lines.dismiss).toContain(opponentLine(p, champ.id, 'before'));
});

test('fightSetupData: ausdauer max(60, energie), reaktion aus stärke', () => {
  const p = fresh();
  book(p, 'brandauer');
  p.career.energy = 40;
  const o = opponentById('brandauer')!;
  const d = fightSetupData(p, p.career.booked!);
  expect(d.stamina).toBe(60);
  expect(d.reaction).toBe(opponentReaction(opponentStrength(o, 0)));
  expect(d.crowd).toBeCloseTo(0.35, 5);
  expect(d.accessories).toEqual(o.accessories);
  expect(d.p2.name).toBe(o.nickname);
  p.career.energy = 90;
  p.career.fame = 100;
  expect(fightSetupData(p, p.career.booked!).stamina).toBe(90);
  expect(fightSetupData(p, p.career.booked!).crowd).toBeCloseTo(1, 5);
});

function aiFight(a: StyleDef, b: StyleDef, reactionB: number, seed: number): 0 | 1 | null {
  const m = createMatchFromDefs(a, b, seed);
  const ai0 = new AiController(seed * 7 + 1);
  const ai1 = new AiController(seed * 13 + 5, reactionB);
  for (let t = 0; t < 3 * 7200 + 3 * 180 + 2000 && !m.result; t++) stepMatch(m, [ai0.decide(m, 0), ai1.decide(m, 1)]);
  return m.result?.winner ?? null;
}

test('schwierigkeit: frischer kämpfer (ki) verliert klar gegen den champion, gegen platz 12 kein favorit', () => {
  const me = buildStyle(createProfile('Neu', 'boxing', defaultAppearance('boxing'), 'n'));
  const champ = ROSTER[0];
  const rival = opponentById(RIVAL_ID)!;
  let champWins = 0;
  let myWinsVsRival = 0;
  for (let s = 1; s <= 6; s++) {
    if (aiFight(me, opponentStyle(champ, 0), opponentReaction(opponentStrength(champ, 0)), s) === 1) champWins++;
    if (aiFight(me, opponentStyle(rival, 0), opponentReaction(opponentStrength(rival, 0)), s) === 0) myWinsVsRival++;
  }
  expect(champWins).toBeGreaterThanOrEqual(5);
  expect(myWinsVsRival).toBeLessThanOrEqual(3);
}, 60000);

test('begonnener, nie beendeter kampf: schlafen am samstag zählt als aufgegeben, nicht als nicht erschienen', () => {
  const p = fresh();
  book(p, 'brandauer', { started: true });
  sleep(p);
  expect(p.career.record.losses).toBe(1);
  expect(p.career.booked).toBeNull();
  expect(p.career.news.join(' ')).not.toMatch(/nicht erschienen/);
});

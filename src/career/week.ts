import { random, type Rng } from '../core/rng';
import { applySession, canQuickTrain, type SessionKind, type SessionResult, type StatKey } from '../progress/training';
import type { FighterProfile } from '../progress/types';
import type { StyleId } from '../sim/types';
import { decayMuscle } from '../fitness/train';
import { HEALED, hardTraining, healNight } from './injury';
import { boutText, resolveNight, rivalNews, settleAbandoned } from './night';
import { opponentStyle, styleRating } from './opponent';
import { opponentById } from './roster';
import { FIGHT_DAY, PLAYER, placeOf, weekOf, weekdayOf, type CareerState, type Offer } from './state';
import { TRAINING_SWEAT, WEIGH_DAY, dietEnergy, nightWeight, offerLimit, sweat, weighIn, weighText } from './weight';

export const ENERGY_COST = { drill: 30, sparring: 40, quick: 15, trainingFight: 20 };

/** Ertrag nach Müdigkeit: ab 30 Energie voll, darunter die Hälfte, bei 0 ein Viertel. */
export function energyFactor(energy: number): number {
  return energy >= 30 ? 1 : energy > 0 ? 0.5 : 0.25;
}

export function spendEnergy(c: CareerState, n: number): void {
  c.energy = Math.max(0, c.energy - n);
  c.fresh = false;
}

export type TrainResult = SessionResult & { factor: number };

/** Eine Trainingseinheit mit Energie: kostet Energie, zählt (ab 30 Energie) für Revanche-Sperren, müde gibt es weniger Ertrag. */
export function train(p: FighterProfile, gym: StyleId, kind: SessionKind, quality: number, focus?: StatKey): TrainResult {
  const c = p.career;
  if (kind === 'quick' && !canQuickTrain(p, gym)) return { ...applySession(p, gym, kind, quality, focus), factor: 1 };
  const factor = energyFactor(c.energy);
  spendEnergy(c, ENERGY_COST[kind]);
  sweat(c, TRAINING_SWEAT);
  if (kind === 'sparring') hardTraining(c);
  // Nur echtes Training (nicht völlig erschöpft) zählt für die Revanche: vorher stärker werden.
  if (factor === 1) for (const b of Object.values(c.blocks)) b.units += 1;
  return { ...applySession(p, gym, kind, quality, focus, factor), factor };
}

/** Wie viele Plätze über dir der Veranstalter Gegner anbietet. */
export function offerReach(fame: number): number {
  return fame < 25 ? 2 : fame < 60 ? 3 : 4;
}

/** Respekt, ab dem sich die Plätze 3, 2 und 1 mit dir ansetzen lassen. */
export function respectNeeded(place: number): number {
  return place === 1 ? 70 : place === 2 ? 55 : place === 3 ? 40 : 0;
}

function blocked(c: CareerState, id: string): boolean {
  const b = c.blocks[id];
  return !!b && (c.day < b.untilDay || b.units < 3);
}

function candidates(c: CareerState): string[] {
  const me = placeOf(c, PLAYER);
  const reach = offerReach(c.fame);
  return c.ladder.filter((id, i) => {
    const place = i + 1;
    return id !== PLAYER && place >= me - reach && place <= me + 2 && !blocked(c, id) && (place > me || c.respect >= respectNeeded(place));
  });
}

function makeOffer(p: FighterProfile, id: string): Offer {
  const c = p.career;
  const o = opponentById(id)!;
  return {
    opponent: id,
    mainEvent: c.fame >= 45 || placeOf(c, id) <= 3,
    underdog: styleRating(opponentStyle(o, weekOf(c))) > styleRating(p.stats),
    rival: !!o.rival,
    rematch: !!c.met[id],
    limit: offerLimit(p, id),
  };
}

function pickWeighted(rng: Rng, ids: string[]): string {
  const w = ids.map((id) => (opponentById(id)?.rival ? 3 : 1));
  let r = random(rng) * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < ids.length; i++) {
    r -= w[i];
    if (r < 0) return ids[i];
  }
  return ids[ids.length - 1];
}

/** Beginn eines Tages: Montag bis Freitag gibt es (einmal pro Woche) Angebote, ab Samstag keine offenen mehr. */
export function beginDay(p: FighterProfile): void {
  const c = p.career;
  const week = weekOf(c);
  if (weekdayOf(c) >= FIGHT_DAY) {
    c.offers = [];
    return;
  }
  if (c.offersWeek >= week) return;
  c.offersWeek = week;
  if (c.booked) return;
  const pool = candidates(c);
  const rng: Rng = { seed: (c.seed ^ Math.imul(week + 1, 7919)) >>> 0 || 1 };
  const n = Math.min(pool.length, c.fame >= 30 ? 2 : 1);
  const picked: string[] = [];
  for (let i = 0; i < n; i++) {
    const id = pickWeighted(rng, pool.filter((x) => !picked.includes(x)));
    picked.push(id);
  }
  c.offers = picked.map((id) => makeOffer(p, id));
  if (c.offers.length === 0) c.news.push('Diese Woche hat der Veranstalter nichts für dich.');
  else {
    const names = c.offers.map((o) => `„${opponentById(o.opponent)!.nickname}“`).join(' oder ');
    c.news.push(`Der Veranstalter bietet dir für Samstag einen Kampf an: ${names}.`);
  }
}

function canAnswer(c: CareerState, i: number): boolean {
  return weekdayOf(c) < FIGHT_DAY && !c.booked && i >= 0 && i < c.offers.length;
}

export function acceptOffer(p: FighterProfile, i: number): void {
  const c = p.career;
  if (!canAnswer(c, i)) return;
  const o = c.offers[i];
  c.booked = o;
  c.offers = [];
  if (o.underdog) c.respect = Math.min(100, c.respect + 2);
}

export function declineOffer(p: FighterProfile, i: number): void {
  const c = p.career;
  if (!canAnswer(c, i)) return;
  const [o] = c.offers.splice(i, 1);
  if (o.underdog) c.respect = Math.max(0, c.respect - 3);
}

/** Schlafen: beendet den Tag (Samstag auch den Kampfabend), füllt die Energie und beginnt den nächsten Tag. */
export function sleep(p: FighterProfile): void {
  const c = p.career;
  const news: string[] = [];
  const abandoned = weekdayOf(c) === FIGHT_DAY ? settleAbandoned(p) : null;
  if (abandoned) {
    news.push('Dein abgebrochener Kampf zählt als Aufgabe.', ...abandoned.results.slice(0, 3).map(boutText));
  } else if (weekdayOf(c) === FIGHT_DAY && c.nightDoneWeek < weekOf(c)) {
    if (c.booked) {
      const o = opponentById(c.booked.opponent);
      if (c.booked.underdog) c.respect = Math.max(0, c.respect - 3);
      news.push(`Du bist nicht erschienen. ${o ? `„${o.nickname}“` : 'Dein Gegner'} erzählt jedem, du hättest gekniffen.`);
      c.booked = null;
    }
    news.push(...resolveNight(p).slice(0, 3).map(boutText));
  }
  // Freitag mit Kampf, aber nicht beim Wiegen gewesen: der Veranstalter wiegt dich noch am Abend
  if (weekdayOf(c) === WEIGH_DAY && c.booked && !c.booked.weighIn) {
    const o = opponentById(c.booked.opponent);
    const w = weighIn(p);
    if (w) news.push(`Du warst nicht beim Wiegen – der Veranstalter hat dich spät abends noch auf die Waage gestellt. ${weighText(w, o?.nickname ?? '?')}`);
  }
  // nach dem Wiegen trinkt man alles zurück
  nightWeight(p, c.weighedDay === c.day);
  c.day += 1;
  c.energy = c.recovery.shift() ?? 100;
  dietEnergy(c);
  for (const k of healNight(c)) news.push(HEALED[k]);
  const lost = decayMuscle(p);
  if (lost > 0) news.push(`Seit über einer Woche kein Krafttraining: Muskeln −${lost} (jetzt ${Math.round(p.fitness.muscle)}).`);
  if (weekdayOf(c) === 0) {
    c.offers = [];
    const idle = weekOf(c) - 1 - c.lastFightWeek;
    if (idle >= 2 && c.fame > 0) {
      c.fame = Math.max(0, c.fame - 3);
      news.push('Die Leute fragen sich, wo du steckst. Deine Bekanntheit sinkt.');
    }
  }
  if (weekdayOf(c) === 0) {
    const r = rivalNews(p);
    if (r) news.push(r);
  }
  c.news = news;
  c.fresh = true;
  beginDay(p);
}

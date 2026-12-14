import { random } from '../core/rng';
import type { FighterProfile } from '../progress/types';
import { opponentById } from './roster';
import { hashSeed, weekOf, weekdayOf, type CareerState, type WeighIn } from './state';

/** Gewicht ohne Muskeln (kg); Muskeln aus dem Fitnessstudio machen schwerer. */
export const BASE_WEIGHT = 75;
/** Höchstens so viel Wasser lässt sich ausschwitzen (kg). */
export const MAX_WATER = 5;
/** Jede Trainingseinheit schwitzt so viel aus (kg). */
export const TRAINING_SWEAT = 0.3;
/** Sauna im Fitnessstudio: Wasser (kg) und Energie. */
export const SAUNA_WATER = 1.5;
export const SAUNA_ENERGY = 15;
/** Knapp essen: so viel weniger je Nacht, und morgens höchstens so viel Energie. */
export const DIET_LOSS = 0.35;
export const DIET_ENERGY = 85;
/** Normal essen: so schnell geht es zurück zum natürlichen Gewicht. */
const GAIN_PER_NIGHT = 0.3;
const LOSS_PER_NIGHT = 0.15;
/** Weiter als so viel unter das natürliche Gewicht kommt man mit knappem Essen nicht (kg). */
const MAX_DIET = 8;
/** Über Nacht kommt so viel vom ausgeschwitzten Wasser zurück. */
const REFILL = 0.75;

const r2 = (v: number) => Math.round(v * 100) / 100;

/** Natürliches Gewicht des eigenen Kämpfers (kg). */
export function naturalWeight(p: FighterProfile): number {
  return r2(BASE_WEIGHT + p.fitness.muscle / 10);
}

/** Was die Waage gerade zeigt (kg). */
export function scaleWeight(c: CareerState): number {
  return r2(c.weight - c.water);
}

/** Wasser ausschwitzen (Training, Sauna). */
export function sweat(c: CareerState, kg: number): void {
  c.water = r2(Math.min(MAX_WATER, c.water + kg));
}

/** Sauna: schwitzt Wasser aus, kostet Energie, zählt nicht als Training. */
export function sauna(p: FighterProfile): void {
  const c = p.career;
  c.energy = Math.max(0, c.energy - SAUNA_ENERGY);
  c.fresh = false;
  sweat(c, SAUNA_WATER);
}

/** Eine Nacht: essen (knapp oder normal) und trinken. `drankAll`: nach dem Wiegen kommt alles Wasser zurück. */
export function nightWeight(p: FighterProfile, drankAll = false): void {
  const c = p.career;
  if (c.diet) c.weight = r2(Math.max(Math.min(c.weight, naturalWeight(p) - MAX_DIET), c.weight - DIET_LOSS));
  else {
    const d = naturalWeight(p) - c.weight;
    c.weight = r2(c.weight + Math.max(-LOSS_PER_NIGHT, Math.min(GAIN_PER_NIGHT, d)));
  }
  c.water = drankAll ? 0 : r2(c.water * (1 - REFILL));
}

/** Morgens: wer knapp isst, hat weniger Energie. */
export function dietEnergy(c: CareerState): void {
  if (c.diet) c.energy = Math.min(c.energy, DIET_ENERGY);
}

/** Das Limit, das der Veranstalter für einen Kampf verlangt (kg, auf 0,5 gerundet). */
export function offerLimit(p: FighterProfile, opponent: string): number {
  const me = naturalWeight(p);
  const opp = opponentById(opponent)?.weight ?? me;
  const raw = Math.max(me - 4, Math.min(me + 3, (opp + me) / 2 - 2));
  return Math.round(raw * 2) / 2;
}

/** Alte Spielstände: fehlendes Gewicht und Limits ergänzen (nach dem Laden von Karriere und Fitness). */
export function repairWeight(p: FighterProfile): void {
  const c = p.career;
  if (!(c.weight > 0)) c.weight = naturalWeight(p);
  for (const o of c.offers) if (!(o.limit > 0)) o.limit = offerLimit(p, o.opponent);
  if (c.booked && !(c.booked.limit > 0)) c.booked.limit = offerLimit(p, c.booked.opponent);
}

/** Am Freitagabend wird gewogen. */
export const WEIGH_DAY = 4;
/** Bis hierhin drückt der Veranstalter ein Auge zu; bis MAX_OVER verlangt der Gegner einen Vorteil, darüber sagt er ab. */
export const GRACE = 0.5;
export const MAX_OVER = 2;
/** So viel Wasser (kg) lässt sich ohne Folgen abkochen; je 3 kg mehr ganz ausgezehrt. */
const FREE_WATER = 1;
const DRAIN_SPAN = 3;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const r1 = (v: number) => Math.round(v * 10) / 10;

/** Ausgezehrt 0..1 nach so viel abgekochtem Wasser (kg). */
export function drainOf(water: number): number {
  return clamp01((water - FREE_WATER) / DRAIN_SPAN);
}

/** Wiegen am Freitag (oder beim Schlafen am Freitag nachgeholt). Nur einmal; ohne Kampf oder an einem anderen Tag null. */
export function weighIn(p: FighterProfile): WeighIn | null {
  const c = p.career;
  const b = c.booked;
  if (!b || weekdayOf(c) !== WEIGH_DAY) return null;
  if (b.weighIn) return b.weighIn;
  const o = opponentById(b.opponent);
  const me = scaleWeight(c);
  const over = r2(me - b.limit);
  const drained = r2(drainOf(c.water));
  // Der Gegner kocht nur Wasser ab; je mehr, desto eher verfehlt er.
  const natural = o?.weight ?? b.limit;
  const cut = natural - b.limit;
  const oppDrained = cut > 0 ? r2(drainOf(cut)) : 0;
  const rng = { seed: hashSeed(`${c.seed}:${weekOf(c)}:${b.opponent}:waage`) };
  const missChance = 0.05 + 0.04 * Math.max(0, cut - 3);
  const missed = cut > 0 && random(rng) < missChance;
  const oppOver = missed ? r1(0.6 + random(rng) * 1.2) : 0;
  const opp = cut > 0 ? r2(b.limit + oppOver - (missed ? 0 : r1(random(rng) * 0.4))) : natural;
  const verdict: WeighIn['verdict'] = over <= GRACE ? 'made' : over <= MAX_OVER || b.rival ? 'penalty' : 'off';
  const w: WeighIn = { me, opp, limit: b.limit, drained, oppDrained, over, oppOver, verdict };
  c.weighedDay = c.day;
  if (oppOver > 0) c.respect = Math.min(100, c.respect + 2);
  if (verdict === 'penalty') c.respect = Math.max(0, c.respect - 3);
  if (verdict === 'off') {
    c.respect = Math.max(0, c.respect - 5);
    c.fame = Math.max(0, c.fame - 2);
    c.booked = null;
  } else b.weighIn = w;
  return w;
}

/** Kurztext zum Wiegen (Morgenmeldung, Szene). */
export function weighText(w: WeighIn, nickname: string): string {
  const kg = (v: number) => v.toFixed(1).replace('.', ',');
  if (w.verdict === 'off') return `Du bringst ${kg(w.me)} kg auf die Waage, Limit ${kg(w.limit)}. „${nickname}“ sagt den Kampf ab.`;
  if (w.verdict === 'penalty') return `Du bringst ${kg(w.me)} kg auf die Waage, Limit ${kg(w.limit)}. „${nickname}“ verlangt einen Vorteil: Du gehst müde in den Ring.`;
  return `Du bringst ${kg(w.me)} kg auf die Waage, Limit ${kg(w.limit)}: gemacht.`;
}

/** Kilogramm mit einer Nachkommastelle und Komma: „73,5“. */
export function kgText(v: number): string {
  return v.toFixed(1).replace('.', ',');
}

/** „Limit 73,5 kg · du 75,0 (noch −1,5)“ für Angebote, Zuhause und Morgenmeldung. */
export function limitText(p: FighterProfile, limit: number): string {
  const me = scaleWeight(p.career);
  const need = me - limit;
  return `Limit ${kgText(limit)} kg · du ${kgText(me)}${need > 0.05 ? ` (noch −${kgText(need)})` : ' (drunter)'}`;
}

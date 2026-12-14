import { fightTally, type Tally } from '../sim/tally';
import { random, type Rng } from '../core/rng';
import type { FighterProfile } from '../progress/types';
import type { Accessory } from '../render/accessories';
import type { Match, ResultMethod, StyleDef, SubmissionId } from '../sim/types';
import { NUMBABLE, NUMB_LEFT, afterNumbed, injuriesFromFight, residual } from './injury';
import { opponentReaction, opponentStrength, opponentStyle, styleRating } from './opponent';
import { RIVAL_ID, opponentById, type LineKind } from './roster';
import { PLAYER, hashSeed, placeOf, weekOf, type CareerState, type InjuryKind, type Offer } from './state';

export interface Bout {
  a: string;
  b: string;
  winner?: string;
  method?: string;
}

export interface NightCard {
  week: number;
  main: Bout;
  /** Alle Kämpfe des Abends; der eigene (falls gebucht) hat a = PLAYER. */
  bouts: Bout[];
}

export interface FightOutcome {
  winner: 'player' | 'opponent' | null;
  method: ResultMethod | 'Aufgegeben';
  /** Eigene Punkte / alle Punkte (0..1). */
  share: number;
  /** Endzustand deines Kämpfers (fehlt bei Abbruch). */
  wear?: FightWear;
  /** Zettel des Trainers über den ganzen Kampf: [du, er] (fehlt bei Abbruch). */
  tally?: [Tally, Tally];
}

/** Was vom Kampf an deinem Kämpfer hängen bleibt. */
export interface FightWear {
  cut: number;
  body: number;
  leg: number;
  knockdowns: number;
  /** Griff, mit dem du abgeklopft hast (null: kein Aufgeben). */
  sub: SubmissionId | null;
}

export interface FightReport {
  placeBefore: number;
  placeAfter: number;
  /** Änderung der Bekanntheit. */
  fame: number;
  /** Änderung des Respekts. */
  respect: number;
  line: string;
  results: Bout[];
  /** Neue oder schlimmere Verletzungen. */
  injuries: InjuryKind[];
}

const BACKGROUND_BOUTS = 3;
/** Wer das Limit verfehlt, geht mit so viel weniger Ausdauer in den Ring. */
export const WEIGHT_PENALTY = 15;
/** Gewichtsvorteil: so viel Schlagkraft je kg, höchstens 6 %. */
const WEIGHT_EDGE_PER_KG = 0.01;
const WEIGHT_EDGE_MAX = 0.06;
const FINISH: (ResultMethod | 'Aufgegeben')[] = ['KO', 'TKO', 'Submission'];

const clamp = (v: number) => Math.max(0, Math.min(100, v));
const rngFor = (c: CareerState, salt: number): Rng => ({ seed: (c.seed ^ Math.imul(weekOf(c) + 1, salt)) >>> 0 || 1 });

function nick(id: string): string {
  return id === PLAYER ? 'Du' : opponentById(id)?.nickname ?? id;
}

function strengthOf(c: CareerState, id: string): number {
  const o = opponentById(id);
  return o ? opponentStrength(o, weekOf(c)) : 0;
}

/**
 * Hintergrundkämpfe: Der Rivale kämpft jede Woche (die Leute wollen ihn sehen) gegen den Gegner direkt über ihm,
 * dazu benachbarte Gegner der Rangliste (ohne dich und deinen Gegner) per Zufall – insgesamt drei Kämpfe.
 */
function backgroundBouts(c: CareerState, opponent: string | null): Bout[] {
  const rng = rngFor(c, 104729);
  let list = c.ladder.filter((id) => id !== PLAYER && id !== opponent);
  const chosen: Bout[] = [];
  const ri = list.indexOf(RIVAL_ID);
  if (ri >= 0 && list.length > 1) {
    const partner = ri > 0 ? list[ri - 1] : list[ri + 1];
    chosen.push(ri > 0 ? { a: partner, b: RIVAL_ID } : { a: RIVAL_ID, b: partner });
    list = list.filter((id) => id !== RIVAL_ID && id !== partner);
  }
  const pairs: Bout[] = [];
  for (let i = random(rng) < 0.5 ? 0 : 1; i + 1 < list.length; i += 2) pairs.push({ a: list[i], b: list[i + 1] });
  for (let i = pairs.length - 1; i > 0; i--) {
    const j = Math.floor(random(rng) * (i + 1));
    [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
  }
  chosen.push(...pairs.slice(0, BACKGROUND_BOUTS - chosen.length));
  return chosen.sort((x, y) => placeOf(c, x.a) - placeOf(c, y.a));
}

/** Das Plakat des Kampfabends dieser Woche (ändert nichts). */
export function nightCard(p: FighterProfile): NightCard {
  const c = p.career;
  const opp = c.booked?.opponent ?? null;
  const others = backgroundBouts(c, opp);
  const own: Bout | null = opp ? { a: PLAYER, b: opp } : null;
  const bouts = own ? [own, ...others] : others;
  const main = own && c.booked!.mainEvent ? own : others[0] ?? own!;
  return { week: weekOf(c), main, bouts };
}

/** Entscheidet die Hintergrundkämpfe (nach Stärke, mit Zufall) und verschiebt die Rangliste. Nur einmal pro Woche. */
export function resolveNight(p: FighterProfile, card?: NightCard): Bout[] {
  const c = p.career;
  if (c.nightDoneWeek >= weekOf(c)) return [];
  c.nightDoneWeek = weekOf(c);
  const bouts = (card ?? nightCard(p)).bouts.filter((b) => b.a !== PLAYER && b.b !== PLAYER);
  const rng = rngFor(c, 15485863);
  return bouts.map(({ a, b }) => {
    const pa = 1 / (1 + Math.exp(-(strengthOf(c, a) - strengthOf(c, b)) * 15));
    const winner = random(rng) < pa ? a : b;
    const loser = winner === a ? b : a;
    const roll = random(rng);
    const method = roll < 0.5 ? 'Entscheidung' : roll < 0.8 ? 'KO' : 'Submission';
    const wi = c.ladder.indexOf(winner);
    const li = c.ladder.indexOf(loser);
    if (wi > li) [c.ladder[wi], c.ladder[li]] = [c.ladder[li], c.ladder[wi]];
    return { a, b, winner, method };
  });
}

export function boutText(b: Bout): string {
  if (!b.winner) return `${nick(b.a)} gegen ${nick(b.b)}`;
  const loser = b.winner === b.a ? b.b : b.a;
  return `„${nick(b.winner)}“ besiegt „${nick(loser)}“ (${b.method}).`;
}

/** Ausgang eines Karriere-Kampfs aus Sicht des Spielers (Seite 0). Abbruch in der Pause zählt als Aufgabe. */
/** Ausgang eines abgebrochenen Kampfes. */
export const ABANDONED: FightOutcome = { winner: 'opponent', method: 'Aufgegeben', share: 0 };

/** Ein begonnener, nie beendeter Kampf (Seite neu geladen, Tab geschlossen) zählt als Aufgabe. */
export function settleAbandoned(p: FighterProfile): FightReport | null {
  return p.career.booked?.started ? applyFight(p, ABANDONED) : null;
}

export function outcomeOf(m: Match): FightOutcome {
  if (!m.result) return ABANDONED;
  let mine = 0;
  let all = 0;
  for (const [a, b] of m.score) {
    mine += a;
    all += a + b;
  }
  const w = m.result.winner;
  const f = m.fighters[0];
  const sub = m.result.method === 'Submission' && w === 1 && m.submission ? m.submission.id : null;
  const wear: FightWear = { cut: f.cut, body: f.body, leg: f.leg, knockdowns: f.knockdowns, sub };
  return { winner: w === 0 ? 'player' : w === 1 ? 'opponent' : null, method: m.result.method, share: all > 0 ? mine / all : 0.5, wear, tally: [fightTally(m, 0), fightTally(m, 1)] };
}

function pick(lines: string[], seed: number): string {
  return lines[Math.floor(random({ seed: seed || 1 }) * lines.length)];
}

/** Spruch eines Gegners vor oder nach dem Kampf, passend zur Lage. */
export function opponentLine(p: FighterProfile, id: string, moment: 'before' | 'after', o?: FightOutcome): string {
  const c = p.career;
  const opp = opponentById(id);
  if (!opp) return '';
  let kind: LineKind;
  if (moment === 'after') kind = o?.winner === 'opponent' ? 'win' : o?.winner === 'player' ? 'loss' : 'respect';
  else if (c.met[id]) kind = 'rematch';
  else if (c.respect >= 40 || placeOf(c, PLAYER) < placeOf(c, id)) kind = 'respect';
  else if (styleRating(opponentStyle(opp, weekOf(c))) - styleRating(p.stats) > 15) kind = 'dismiss';
  else kind = 'pre';
  return pick(opp.lines[kind], hashSeed(`${id}:${c.day}:${moment}`));
}

/** Spruch des Rivalen für die Morgenmeldung: Spott, bis du ihn geschlagen hast, danach grimmiger Respekt. */
export function rivalNews(p: FighterProfile): string | null {
  const c = p.career;
  const o = opponentById(RIVAL_ID);
  if (!o) return null;
  const beaten = (c.met[RIVAL_ID]?.wins ?? 0) > 0;
  const line = pick(beaten ? o.lines.respect : o.lines.dismiss, hashSeed(`rival:${c.day}`));
  return `„${o.nickname}“ (Platz ${placeOf(c, RIVAL_ID)}) lässt ausrichten: „${line}“`;
}

/** Rechnet den eigenen Kampf ein (Platz, Bekanntheit, Respekt, Erholung) und danach die übrigen Kämpfe des Abends. */
export function applyFight(p: FighterProfile, o: FightOutcome): FightReport {
  const c = p.career;
  const offer = c.booked;
  if (!offer) throw new Error('Kein Kampf gebucht');
  const id = offer.opponent;
  const card = nightCard(p);
  const placeBefore = placeOf(c, PLAYER);
  const higher = placeOf(c, id) < placeBefore;
  const fame0 = c.fame;
  const respect0 = c.respect;
  const met = (c.met[id] ??= { wins: 0, losses: 0 });
  if (o.winner === 'player') {
    c.record.wins++;
    met.wins++;
    let f = FINISH.includes(o.method) ? 10 : 6;
    if (offer.underdog) f += 5;
    if (offer.mainEvent) f += 4;
    if (offer.rival) f += 3;
    c.fame = clamp(c.fame + f);
    if (higher) {
      c.respect = clamp(c.respect + 8);
      const ladder = c.ladder.filter((x) => x !== PLAYER);
      ladder.splice(ladder.indexOf(id), 0, PLAYER);
      c.ladder = ladder;
    }
  } else if (o.winner === 'opponent') {
    c.record.losses++;
    met.losses++;
    c.fame = clamp(c.fame - 4);
    if (higher && o.method === 'Entscheidung' && o.share >= 0.4) c.respect = clamp(c.respect + 3);
    const ladder = c.ladder.filter((x) => x !== PLAYER);
    ladder.splice(Math.min(ladder.length, placeBefore - 1 + 2), 0, PLAYER);
    c.ladder = ladder;
    c.blocks[id] = { untilDay: c.day + 14, units: 0 };
  } else {
    c.record.draws++;
    if (higher) c.respect = clamp(c.respect + 3);
  }
  const hardLoss = o.winner === 'opponent' && (o.method === 'KO' || o.method === 'TKO' || o.method === 'Aufgegeben');
  c.recovery = hardLoss ? [50, 50] : o.method === 'Entscheidung' || o.method === 'Unentschieden' ? [70] : [85];
  c.lastFightWeek = weekOf(c);
  // Spritze: die betäubte Verletzung wird schlimmer; dazu, was dieser Kampf hinterlassen hat
  const injuries = [...new Set([...afterNumbed(c), ...injuriesFromFight(c, o)])];
  c.booked = null;
  c.fresh = false;
  const line = opponentLine(p, id, 'after', o);
  const results = resolveNight(p, card);
  return { placeBefore, placeAfter: placeOf(c, PLAYER), fame: c.fame - fame0, respect: c.respect - respect0, line, results, injuries };
}

/** Was der Kampf braucht: Gegner-Stildaten, Reaktionszeit, deine Startausdauer, Zuschauer und Zubehör. */
export function fightSetupData(p: FighterProfile, offer: Offer): {
  p2: StyleDef; reaction: number; stamina: number; p2Stamina: number; p1Drained: number; weightEdge: number; crowd: number; accessories: Accessory[];
  p1Wear: { cut: number; body: number; leg: number }; concussion: number; armHurt: number;
} {
  const c = p.career;
  const o = opponentById(offer.opponent)!;
  const week = weekOf(c);
  const w = offer.weighIn;
  // Kampfgewicht: du mit zurückgetrunkenem Wasser, der Gegner mit seinem natürlichen Gewicht
  const edge = w ? Math.max(-WEIGHT_EDGE_MAX, Math.min(WEIGHT_EDGE_MAX, (c.weight - o.weight) * WEIGHT_EDGE_PER_KG)) : 0;
  const weightEdge = Math.round(edge * 1000) / 1000;
  const p2 = { ...opponentStyle(o, week), drained: w?.oppDrained ?? 0, weightEdge: -weightEdge };
  // alte Verletzungen: was noch übrig ist; die Spritze dämpft Rippen, Bein und Arm
  const rest = (k: InjuryKind) => {
    const i = c.injuries.find((x) => x.kind === k);
    const r = i ? residual(i, c.day) : 0;
    return offer.numbed && NUMBABLE.includes(k) ? r * NUMB_LEFT : r;
  };
  return {
    p2,
    reaction: opponentReaction(opponentStrength(o, week)),
    // zu schwer: der Gegner verlangt einen Vorteil, du gehst müde in den Ring (und umgekehrt)
    stamina: Math.max(60, c.energy) - (w?.verdict === 'penalty' ? WEIGHT_PENALTY : 0),
    p2Stamina: 100 - (w && w.oppOver > 0 ? WEIGHT_PENALTY : 0),
    p1Drained: w?.drained ?? 0,
    weightEdge,
    p1Wear: { cut: 60 * rest('cut'), body: 70 * rest('ribs'), leg: 70 * rest('leg') },
    concussion: rest('head'),
    armHurt: rest('arm'),
    crowd: 0.35 + 0.65 * (c.fame / 100),
    accessories: [...o.accessories],
  };
}

import { random } from '../core/rng';
import type { Match, MatchResult, Side } from './types';

/** Die drei Punktrichter: jeder gewichtet Schläge und Ringen etwas anders. */
export const JUDGES = [
  { name: 'Okafor', strike: 1.2, grapple: 0.8 },
  { name: 'Weber', strike: 1, grapple: 1 },
  { name: 'Lindqvist', strike: 0.8, grapple: 1.2 },
] as const;

/** Punkte, die ein Niederschlag bei den Richtern wiegt. */
const KNOCKDOWN_WEIGHT = 8;

/** Wertet Runde `r` (0-basiert) bei allen drei Richtern nach dem 10-Punkte-System. */
export function scoreRound(m: Match, r: number): void {
  const s = m.rounds[r];
  JUDGES.forEach((j, i) => {
    const raw = ([0, 1] as Side[]).map((side) => {
      const v = s.strike[side] * j.strike + s.grapple[side] * j.grapple + KNOCKDOWN_WEIGHT * s.knockdowns[1 - side];
      // jeder Richter sieht die Runde etwas anders
      return v * (0.9 + 0.2 * random(m.rng));
    });
    let card: [number, number] = [10, 10];
    if (Math.abs(raw[0] - raw[1]) >= 1) {
      const win: Side = raw[0] > raw[1] ? 0 : 1;
      const lose = (1 - win) as Side;
      const kdMore = s.knockdowns[lose] - s.knockdowns[win];
      const lopsided = (kdMore >= 1 && raw[win] >= 2 * raw[lose]) || kdMore >= 2;
      card = win === 0 ? [10, lopsided ? 8 : 9] : [lopsided ? 8 : 9, 10];
    }
    m.cards[i][r] = card;
  });
}

function totals(m: Match): [number, number][] {
  return m.cards.map((c) => c.reduce<[number, number]>((t, [a, b]) => [t[0] + a, t[1] + b], [0, 0]));
}

/** Urteil nach Zeit: die Mehrheit der Richter entscheidet. */
export function verdict(m: Match): MatchResult {
  const cards = totals(m);
  const wins = [0, 0];
  for (const [a, b] of cards) {
    if (a > b) wins[0]++;
    else if (b > a) wins[1]++;
  }
  const list = cards.map(([a, b]) => `${a}:${b}`).join(', ');
  const base = { round: m.round, timeTicks: m.roundTicks, cards };
  const hi = Math.max(wins[0], wins[1]);
  const lo = Math.min(wins[0], wins[1]);
  if (hi >= 2) {
    const winner: Side = wins[0] > wins[1] ? 0 : 1;
    const kind = hi === 3 ? 'einstimmig' : lo === 1 ? 'geteilt' : 'Mehrheit';
    return { ...base, winner, method: 'Entscheidung', detail: `${kind} ${list}` };
  }
  const kind = hi === 0 ? 'einstimmig unentschieden' : lo === 1 ? 'geteiltes Unentschieden' : 'Mehrheits-Unentschieden';
  return { ...base, winner: null, method: 'Unentschieden', detail: `${kind} ${list}` };
}

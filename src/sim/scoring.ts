import type { Match, MatchResult, Side } from './types';

export function addPoints(m: Match, side: Side, n: number): void {
  const r = Math.min(m.round, m.score.length) - 1;
  m.score[r][side] += n;
}

/** Punktentscheidung: erst gewonnene Runden, dann Gesamtpunkte. */
export function decide(m: Match): MatchResult {
  let wins: [number, number] = [0, 0];
  let total: [number, number] = [0, 0];
  for (const [a, b] of m.score) {
    total = [total[0] + a, total[1] + b];
    if (a > b) wins = [wins[0] + 1, wins[1]];
    else if (b > a) wins = [wins[0], wins[1] + 1];
  }
  const base = { round: m.round, timeTicks: m.roundTicks };
  if (wins[0] !== wins[1]) {
    const winner: Side = wins[0] > wins[1] ? 0 : 1;
    return { ...base, winner, method: 'Entscheidung', detail: `Runden ${wins[winner]}:${wins[1 - winner]}` };
  }
  if (total[0] !== total[1]) {
    const winner: Side = total[0] > total[1] ? 0 : 1;
    return { ...base, winner, method: 'Entscheidung', detail: `Punkte ${Math.round(total[winner])}:${Math.round(total[1 - winner])}` };
  }
  return { ...base, winner: null, method: 'Unentschieden', detail: 'Punktgleich' };
}

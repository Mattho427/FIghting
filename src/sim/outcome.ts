import type { Match, ResultMethod, Side } from './types';

export function endMatch(m: Match, winner: Side | null, method: ResultMethod, detail: string): void {
  if (m.result) return;
  m.result = { winner, method, round: m.round, timeTicks: m.roundTicks, detail };
  m.phase = 'over';
}

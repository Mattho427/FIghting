import type { Match, Side } from './types';

export function addPoints(m: Match, side: Side, n: number): void {
  const r = Math.min(m.round, m.score.length) - 1;
  m.score[r][side] += n;
}

import type { Match, PointKind, Side } from './types';

/** Punkte für `side`; `kind` ordnet sie für die Punktrichter ein (Niederschlag: zählt den Gegner als gefallen). */
export function addPoints(m: Match, side: Side, n: number, kind: PointKind = 'strike'): void {
  const r = Math.min(m.round, m.score.length) - 1;
  m.score[r][side] += n;
  const s = m.rounds[r];
  if (kind === 'knockdown') s.knockdowns[1 - side]++;
  else s[kind][side] += n;
}

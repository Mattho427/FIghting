import type { Match, Side } from './types';
import type { Zone } from './zones';

/** Strichliste des Trainers für eine Seite: Schläge, saubere Treffer nach Zone, Takedowns. */
export interface Tally {
  thrown: number;
  landed: number;
  head: number;
  body: number;
  leg: number;
  tdTry: number;
  td: number;
}

export function emptyTally(): Tally {
  return { thrown: 0, landed: 0, head: 0, body: 0, leg: 0, tdTry: 0, td: 0 };
}

/** Zettel der laufenden Runde (nach dem Ende: der letzten). */
function sheet(m: Match, side: Side): Tally {
  const r = Math.max(1, Math.min(m.round, m.rounds.length)) - 1;
  return m.rounds[r].tally[side];
}

/** Ein begonnener Schlag (Stand, Clinch, Boden). */
export function countThrow(m: Match, side: Side): void {
  sheet(m, side).thrown++;
}

/** Ein sauberer (nicht geblockter) Treffer. */
export function countLanded(m: Match, side: Side, zone: Zone): void {
  const t = sheet(m, side);
  t.landed++;
  t[zone]++;
}

/** Ein aufgelöster Takedown- oder Wurfversuch. */
export function countTakedown(m: Match, side: Side, ok: boolean): void {
  const t = sheet(m, side);
  t.tdTry++;
  if (ok) t.td++;
}

/** Alle Runden zusammen. */
export function fightTally(m: Match, side: Side): Tally {
  const sum = emptyTally();
  for (const r of m.rounds) {
    const t = r.tally[side];
    for (const k of Object.keys(sum) as (keyof Tally)[]) sum[k] += t[k];
  }
  return sum;
}

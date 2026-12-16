import { readKey, writeKey, type KeyValue } from '../core/kv';
import type { Match, StyleId } from '../sim/types';
import type { VenueId } from '../sim/venue';

export const CHALLENGES_DONE = 'underground-fight.challenges';

/** Merkt sich während des Kampfes, was eine Aufgabe verderben kann. */
export class ChallengeWatch {
  /** Du hast im Stand mit etwas anderem als einem Tritt getroffen. */
  nonKick = false;
  /** Der Gegner hat dich zu Boden gebracht (Takedown oder Wurf). */
  takenDown = false;

  observe(m: Match): void {
    for (const e of m.events) {
      if ((e.type === 'hit' || e.type === 'counter') && e.side === 0 && e.strike !== 'kick') this.nonKick = true;
      if ((e.type === 'takedown' || e.type === 'throw') && e.side === 1) this.takenDown = true;
    }
  }
}

export interface Challenge {
  id: string;
  name: string;
  goal: string;
  p1: StyleId;
  p2: StyleId;
  venue: VenueId;
  p1Health?: number;
  /** null: geschafft; sonst der Grund. Läuft erst, wenn du gewonnen hast. */
  rule: (m: Match, w: ChallengeWatch) => string | null;
}

const byKo = (m: Match) => m.result!.method === 'KO' || m.result!.method === 'TKO';

export const CHALLENGES: Challenge[] = [
  { id: 'kicksOnly', name: 'Nur mit den Beinen', goal: 'Gewinne und lande im Stand nur Tritte.', p1: 'taekwondo', p2: 'boxing', venue: 'ring',
    rule: (_m, w) => (w.nonKick ? 'Du hast nicht nur getreten.' : null) },
  { id: 'round1', name: 'Schnelles Ende', goal: 'Gewinne in Runde 1 durch K.o.', p1: 'muaythai', p2: 'kickboxing', venue: 'warehouse',
    rule: (m) => (byKo(m) && m.result!.round === 1 ? null : 'Nicht in Runde 1 durch K.o.') },
  { id: 'submission', name: 'Abklopfen lassen', goal: 'Gewinne im Käfig per Aufgabe.', p1: 'bjj', p2: 'wrestling', venue: 'cage',
    rule: (m) => (m.result!.method === 'Submission' ? null : 'Nicht per Aufgabe gewonnen.') },
  { id: 'halfHealth', name: 'Mit halbem Leben', goal: 'Starte mit 50 Leben und gewinne trotzdem.', p1: 'boxing', p2: 'karate', venue: 'garage', p1Health: 50,
    rule: () => null },
  { id: 'stayUp', name: 'Bleib stehen', goal: 'Gewinne, ohne einmal zu Boden gebracht zu werden.', p1: 'kickboxing', p2: 'sambo', venue: 'ship',
    rule: (_m, w) => (w.takenDown ? 'Du wurdest zu Boden gebracht.' : null) },
  { id: 'roof', name: 'Auf nassem Dach', goal: 'Gewinne auf dem Dach durch K.o.', p1: 'capoeira', p2: 'kungfu', venue: 'roof',
    rule: (m) => (byKo(m) ? null : 'Nicht durch K.o. gewonnen.') },
];

/** null: geschafft; sonst der Grund. */
export function judgeChallenge(c: Challenge, m: Match, w: ChallengeWatch): string | null {
  if (!m.result) return 'Abgebrochen.';
  if (m.result.winner !== 0) return m.result.winner === null ? 'Unentschieden.' : 'Verloren.';
  return c.rule(m, w);
}

export function readDone(kv: KeyValue | null): Set<string> {
  try {
    const v: unknown = JSON.parse(readKey(kv, CHALLENGES_DONE) ?? '[]');
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

export function markDone(kv: KeyValue | null, id: string): void {
  const done = readDone(kv);
  done.add(id);
  writeKey(kv, CHALLENGES_DONE, JSON.stringify([...done]));
}

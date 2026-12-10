import { emptyButtons, type Buttons, type Intent } from '../src/core/input';
import { stepMatch } from '../src/sim/match';
import type { Match, MatchEvent } from '../src/sim/types';

export function intent(held: Partial<Buttons> = {}, pressed: Partial<Buttons> = {}): Intent {
  return { held: { ...emptyButtons(), ...held, ...pressed }, pressed: { ...emptyButtons(), ...pressed } };
}

export const IDLE = intent();

/** Läuft n Ticks; Eingaben pro Tick über Funktionen oder feste Intents. Sammelt alle Events. */
export function run(
  m: Match,
  n: number,
  i0: Intent | ((t: number) => Intent) = IDLE,
  i1: Intent | ((t: number) => Intent) = IDLE,
): MatchEvent[] {
  const events: MatchEvent[] = [];
  for (let t = 0; t < n; t++) {
    const a = typeof i0 === 'function' ? i0(t) : i0;
    const b = typeof i1 === 'function' ? i1(t) : i1;
    stepMatch(m, [a, b]);
    events.push(...m.events);
  }
  return events;
}

/** Drückt eine Taste im ersten Tick, danach nichts. */
export function tap(pressed: Partial<Buttons>, held: Partial<Buttons> = {}): (t: number) => Intent {
  return (t) => (t === 0 ? intent(held, pressed) : intent(held));
}

export function place(m: Match, x0: number, x1: number): void {
  m.fighters[0].x = x0;
  m.fighters[1].x = x1;
}

import { random } from '../src/core/rng';

/** Seed, dessen erste Zufallszahl unter 0.03 (low) bzw. über 0.97 (high) liegt. */
export function seedWhere(low: boolean): number {
  for (let s = 1; s < 100000; s++) {
    const v = random({ seed: s });
    if (low ? v < 0.03 : v > 0.97) return s;
  }
  throw new Error('kein Seed');
}

import type { Fighter, Match, MoveDef, Side } from './types';

/** Erschöpfung im Körper: schwere Arme, sinkende Deckung, Luft weg nach Körpertreffern. */

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Faust und Ellbogen gehen auf die Arme; Kicks und Knie nicht. */
export function usesArms(move: MoveDef): boolean {
  return move.kind === 'punch' || move.kind === 'elbow';
}

/** Trainierte Schultern: schnelle Hände (Boxer) ermüden langsamer. */
export function armConditioning(f: Fighter): number {
  return 1.5 - f.style.stats.speed / 100;
}

const addArms = (f: Fighter, n: number) => {
  f.arms = Math.min(100, f.arms + n * armConditioning(f));
};

/** Ein Schlag mit Faust oder Ellbogen. */
export function armCost(f: Fighter, move: MoveDef): void {
  if (usesArms(move)) addArms(f, 3 + 0.4 * move.damage);
}

/** Ins Leere geschlagen: kostet extra. */
export function armWhiff(f: Fighter, move: MoveDef): void {
  if (usesArms(move)) addArms(f, 2);
}

/** Einen Treffer im Block abfangen. */
export function armBlock(f: Fighter, move: MoveDef): void {
  addArms(f, 0.6 * move.damage);
}

/** Die Deckung oben halten (je Tick). */
export function armHold(f: Fighter): void {
  addArms(f, 0.02);
}

/** Erholung, solange man weder schlägt noch blockt (je Tick). */
export function armRecover(f: Fighter): void {
  f.arms = Math.max(0, f.arms - 0.05 * (0.7 + f.style.stats.cardio / 200));
}

/** In der Rundenpause bleibt so viel übrig. */
export const ARM_BREAK = 0.4;

/** Wie schwer die Arme sind (0..1). */
export function heavy(f: Pick<Fighter, 'arms'>): number {
  return clamp01((f.arms - 30) / 70);
}

/** Wie weit die Deckung hängt (0..1): schwere Arme oder keine Luft mehr. */
export function droop(f: Pick<Fighter, 'arms' | 'stamina'>): number {
  return Math.max(clamp01((f.arms - 40) / 60), clamp01((40 - f.stamina) / 40));
}

/** Tempo eines Schlags mit schweren Armen (Faktor auf Anlauf und Erholung). */
export function armFrames(f: Fighter, move: MoveDef): number {
  return usesArms(move) ? 1 + 0.3 * heavy(f) : 1;
}

/** Wucht eines Schlags mit schweren Armen. */
export function armPower(f: Fighter, move: MoveDef): number {
  return usesArms(move) ? 1 - 0.25 * heavy(f) : 1;
}

/** Außer Atem: Aktionen dauern so viel länger. */
export const WINDED_SLOW = 1.15;

/** Sauberer Körpertreffer: Luft weg (Ausdauer runter, kurz keine Erholung). */
export function windHit(m: Match, attacker: Side, def: Fighter, move: MoveDef, mult: number): void {
  const loss = 0.5 * move.damage * mult;
  def.stamina = Math.max(0, def.stamina - loss);
  def.winded = Math.max(def.winded, Math.round(20 + 3 * move.damage));
  if (move.damage >= 10 && loss >= 6) m.events.push({ type: 'winded', side: attacker, x: def.x, text: 'LUFT WEG!' });
}

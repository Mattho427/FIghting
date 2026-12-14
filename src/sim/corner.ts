import { random } from '../core/rng';
import { JUDGES } from './judges';
import type { Match, Side } from './types';

/** Ab diesem Cut schaut der Ringarzt in der Pause nach. */
export const DOCTOR_CHECK = 70;

/**
 * Arbeit der Ecke am Anfang der Rundenpause: Cutman und Eis, danach der Ringarzt.
 * Gibt die Seite zurück, deren Kampf der Arzt beendet, sonst null.
 */
export function cornerWork(m: Match): Side | null {
  for (const f of m.fighters) {
    f.cut = Math.max(0, f.cut - 20);
    f.swell = Math.max(0, f.swell - 10);
  }
  for (const f of m.fighters) {
    if (f.cut < DOCTOR_CHECK) continue;
    m.events.push({ type: 'doctor', side: f.side, x: f.x, text: 'RINGARZT!' });
    if (random(m.rng) < (f.cut - 60) / 40) return f.side;
  }
  return null;
}

const WEBER = JUDGES.findIndex((j) => j.name === 'Weber');

function weberTotals(m: Match): [number, number] {
  return (m.cards[WEBER] ?? []).reduce<[number, number]>((t, c) => (c ? [t[0] + c[0], t[1] + c[1]] : t), [0, 0]);
}

/** Liegt `side` nach den bisherigen Runden auf Webers Zettel hinten? */
export function behindOnCards(m: Match, side: Side): boolean {
  const t = weberTotals(m);
  return t[side] < t[1 - side];
}

/** Ein Satz der Ecke nach Runde `m.round` (die erste passende Regel gilt). */
export function cornerAdvice(m: Match, side: Side): string {
  const me = m.fighters[side];
  const opp = m.fighters[1 - side];
  if (me.cut >= 40) return 'Der Cut blutet – halt die Deckung hoch!';
  if (me.arms >= 60) return 'Deine Arme sind schwer – weniger schlagen, mehr bewegen.';
  if (opp.arms >= 60) return 'Seine Hände kommen runter – jetzt zum Kopf!';
  if (me.leg >= 50) return 'Dein Bein ist angeschlagen – raus aus seiner Trittdistanz!';
  if (opp.body >= 40) return 'Sein Körper ist weich – geh zur Leber!';
  if (opp.leg >= 40) return 'Er hinkt schon – bleib an den Lowkicks!';
  const landed = m.rounds[m.round - 1]?.landed[opp.side] ?? {};
  let top = '';
  let n = 0;
  for (const [id, c] of Object.entries(landed)) {
    if (c > n) {
      top = id;
      n = c;
    }
  }
  if (n >= 4) {
    const move = Object.values(opp.style.moves).find((mv) => mv?.id === top);
    if (move) return `Achtung, ${move.name}! Damit trifft er dich immer wieder.`;
  }
  if (m.round === m.config.rounds - 1) {
    if (behindOnCards(m, side)) return 'Du liegst hinten – du brauchst diese Runde!';
    if (behindOnCards(m, opp.side)) return 'Du liegst vorn – kein Risiko mehr!';
  }
  const last = m.cards[WEBER]?.[m.round - 1];
  if (last && last[side] < last[1 - side]) return 'Die Runde ging an ihn – mehr Druck, mehr Hände!';
  return 'Gute Arbeit – bleib bei deinem Plan!';
}

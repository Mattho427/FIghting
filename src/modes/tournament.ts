import { AiController } from '../ai/ai';
import { random, type Rng } from '../core/rng';
import { createMatchFromDefs, stepMatch } from '../sim/match';
import { scaleStyle } from '../sim/scale';
import { FIGHT_STYLES, STYLES } from '../sim/styles';
import type { Side, StyleDef, StyleId } from '../sim/types';
import { DEFAULT_BODY, withBody, type BodyChoice, type WeightClassId } from '../sim/weightclass';

export interface Entrant {
  name: string;
  style: StyleId;
  /** Kämpferin (sonst Kämpfer). */
  female?: boolean;
}

/** Acht Kämpfer im Baum; du bist Platz 0. stages[0] = alle acht, stages[1] die vier Sieger, … stages[3] der Champion. */
export interface Tournament {
  entrants: Entrant[];
  /** 0 Viertelfinale, 1 Halbfinale, 2 Finale, 3 vorbei. */
  round: number;
  stages: number[][];
  /** Du bist ausgeschieden. */
  out: boolean;
  seed: number;
  /** Alle kämpfen in deiner Gewichtsklasse. */
  cls?: WeightClassId;
}

export const ROUND_NAMES = ['VIERTELFINALE', 'HALBFINALE', 'FINALE'];
/** Gegner pro Runde: Anteil der Stilwerte und Reaktionszeit der KI. */
export const ROUND_STRENGTH = [0.85, 0.95, 1];
export const ROUND_REACTION = [16, 13, 10];

const NAMES = ['Kobra', 'Der Bulle', 'Nadel', 'Eisenfaust', 'Schatten', 'Der Doktor', 'Hammerhai', 'Wiesel', 'Granit', 'Funke', 'Der Pfarrer', 'Skorpion'];

/** Höchstens so viele Ticks rechnet ein KI-Kampf (3 Runden plus Pausen und Reserve). */
const MAX_TICKS = 3 * 7200 + 3 * 180 + 2000;

export function createTournament(player: StyleId, seed: number, body: BodyChoice = DEFAULT_BODY): Tournament {
  const rng: Rng = { seed: seed * 977 + 13 };
  // eigener Zufall für Kämpferinnen, damit Namen und Stile wie bisher bleiben
  const women: Rng = { seed: seed * 389 + 7 };
  const pool = [...NAMES];
  const entrants: Entrant[] = [{ name: 'DU', style: player, female: body.female }];
  for (let i = 1; i < 8; i++) {
    const name = pool.splice(Math.floor(random(rng) * pool.length), 1)[0];
    entrants.push({ name, style: FIGHT_STYLES[Math.floor(random(rng) * FIGHT_STYLES.length)], female: random(women) < 0.5 });
  }
  return { entrants, round: 0, stages: [[0, 1, 2, 3, 4, 5, 6, 7]], out: false, seed, cls: body.cls };
}

const bodyOf = (t: Tournament, i: number): BodyChoice => ({ cls: t.cls ?? 'middle', female: !!t.entrants[i].female });

/** Dein Stil im Turnier (deine Klasse, dein Körper). */
export function playerStyle(t: Tournament): StyleDef {
  return withBody(STYLES[t.entrants[0].style]!, bodyOf(t, 0));
}

/** Dein Gegner in der laufenden Runde. */
export function playerOpponent(t: Tournament): number {
  const s = t.stages[t.round];
  const i = s.indexOf(0);
  return s[i % 2 === 0 ? i + 1 : i - 1];
}

export function champion(t: Tournament): number | null {
  return t.stages[3]?.[0] ?? null;
}

/** Stil eines Teilnehmers in Runde `round` (Gegner werden stärker). */
export function entrantStyle(t: Tournament, i: number, round: number): StyleDef {
  return withBody(scaleStyle(STYLES[t.entrants[i].style]!, ROUND_STRENGTH[Math.min(round, 2)]), bodyOf(t, i));
}

/** KI gegen KI mit der echten Simulation; bei Unentschieden nochmal, zuletzt entscheidet das Leben. */
export function aiBout(a: StyleDef, b: StyleDef, seed: number): Side {
  let last = createMatchFromDefs(a, b, seed);
  for (let attempt = 0; attempt < 3; attempt++) {
    const m = createMatchFromDefs(a, b, seed + attempt * 101);
    const ai: [AiController, AiController] = [new AiController(seed * 7 + attempt + 1), new AiController(seed * 13 + attempt + 5)];
    for (let n = 0; n < MAX_TICKS && !m.result; n++) stepMatch(m, [ai[0].decide(m, 0), ai[1].decide(m, 1)]);
    if (m.result && m.result.winner !== null) return m.result.winner;
    last = m;
  }
  return last.fighters[0].health >= last.fighters[1].health ? 0 : 1;
}

/** Trägt deinen Kampf ein und kämpft die anderen Paarungen aus. Ausgeschieden: der Rest wird bis zum Champion gerechnet. */
export function recordPlayer(t: Tournament, won: boolean): void {
  advance(t, won);
  if (!won) {
    t.out = true;
    while (t.round < 3) advance(t, false);
  }
}

function advance(t: Tournament, won: boolean): void {
  const s = t.stages[t.round];
  const next: number[] = [];
  for (let k = 0; k < s.length; k += 2) {
    const a = s[k];
    const b = s[k + 1];
    if (a === 0 && !t.out) next.push(won ? a : b);
    else if (b === 0 && !t.out) next.push(won ? b : a);
    else next.push(aiBout(entrantStyle(t, a, t.round), entrantStyle(t, b, t.round), t.seed * 31 + t.round * 8 + k) === 0 ? a : b);
  }
  t.stages.push(next);
  t.round++;
}

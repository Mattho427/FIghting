import { classEdge } from './weightclass';
import { emptyTally } from './tally';
import type { Intent } from '../core/input';
import { BREAK_TICKS, DAZE_DECAY, ROUNDS, ROUND_TICKS, START_X } from './constants';
import { tickDelayed } from './damage';
import { createFighter } from './fighter';
import { stepClinch } from './grapple';
import { stepGround } from './ground';
import { checkFinish, endRound, stepKnockdown, stepRoundBreak } from './outcome';
import { stepDistance } from './standup';
import { getStyle } from './styles';
import { stepSubmission } from './submission';
import type { Match, MatchConfig, RoundStats, StyleDef, StyleId } from './types';

export function createMatch(p1: StyleId, p2: StyleId, seed: number, config: Partial<MatchConfig> = {}): Match {
  return createMatchFromDefs(getStyle(p1), getStyle(p2), seed, config);
}

/** Kampf mit fertigen Stildaten (z. B. eigener Kämpfer oder skalierter Gegner). */
export function createMatchFromDefs(a: StyleDef, b: StyleDef, seed: number, config: Partial<MatchConfig> = {}): Match {
  const cfg: MatchConfig = { rounds: ROUNDS, roundTicks: ROUND_TICKS, breakTicks: BREAK_TICKS, damageScale: 1, ...config };
  // Gewichtsklassen: der Schwerere schlägt härter (die Karriere setzt ihren Vorteil selbst)
  const edge = classEdge(a, b);
  if (edge !== null) {
    a = { ...a, weightEdge: edge };
    b = { ...b, weightEdge: -edge };
  }
  return {
    tick: 0,
    round: 1,
    roundTicks: 0,
    phase: 'distance',
    fighters: [
      createFighter(a, 0, START_X[0], false),
      createFighter(b, 1, START_X[1], a.outfit.topColor === b.outfit.topColor),
    ],
    clinch: null,
    ground: null,
    submission: null,
    knockdown: null,
    breakTicks: 0,
    score: Array.from({ length: cfg.rounds }, () => [0, 0] as [number, number]),
    rounds: Array.from({ length: cfg.rounds }, (): RoundStats => ({ strike: [0, 0], grapple: [0, 0], knockdowns: [0, 0], landed: [{}, {}], tally: [emptyTally(), emptyTally()] })),
    cards: [[], [], []],
    result: null,
    events: [],
    rng: { seed: seed >>> 0 || 1 },
    config: cfg,
  };
}

export function stepMatch(m: Match, intents: [Intent, Intent]): void {
  m.events = [];
  if (m.phase === 'over') return;
  m.tick++;
  if (m.phase === 'roundBreak') {
    stepRoundBreak(m);
    return;
  }
  for (const f of m.fighters) {
    if (intents[f.side].pressed.block) f.blockPressedAt = m.tick;
    if (f.defendLockout > 0) f.defendLockout--;
    if (f.winded > 0) f.winded--;
    f.daze = Math.max(0, f.daze - DAZE_DECAY);
  }
  switch (m.phase) {
    case 'distance':
      stepDistance(m, intents);
      break;
    case 'clinch':
      stepClinch(m, intents);
      break;
    case 'ground':
      stepGround(m, intents);
      break;
    case 'submission':
      stepSubmission(m, intents);
      break;
    case 'knockdown':
      stepKnockdown(m, intents);
      break;
    default:
      break;
  }
  tickDelayed(m);
  checkFinish(m);
  if (m.result) return;
  m.roundTicks++;
  if (m.roundTicks >= m.config.roundTicks) endRound(m);
}

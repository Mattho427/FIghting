import { describe, expect, test } from 'vitest';
import { AiController } from '../src/ai/ai';
import { enterClinch } from '../src/sim/grapple';
import { POSITIONS, enterGround } from '../src/sim/ground';
import { createMatch, stepMatch } from '../src/sim/match';
import type { GroundPosition, StyleId } from '../src/sim/types';
import { IDLE } from './helpers';
import { aiFight } from './aifight';

/** Wie oft pummelt eine KI (Seite 1, Stil `style`) in 600 Ticks Clinch gegen einen untätigen Gegner? */
function pummels(style: StyleId, seed: number, start = 0): number {
  const m = createMatch('kickboxing', style, seed);
  const ai = new AiController(seed * 17 + 3);
  m.fighters[0].x = 600;
  m.fighters[1].x = 646;
  enterClinch(m);
  m.clinch!.control = start;
  let n = 0;
  let last = -1;
  for (let t = 0; t < 600 && !m.result; t++) {
    if (m.phase !== 'clinch') {
      m.fighters[0].x = 600;
      m.fighters[1].x = 646;
      enterClinch(m);
      m.clinch!.control = start;
    }
    stepMatch(m, [IDLE, ai.decide(m, 1)]);
    const at = m.clinch?.pummelAt[1] ?? -1;
    if (at !== last && at >= 0) n++;
    last = at;
  }
  return n;
}

/** KI (Seite 1) oben in `pos` gegen einen untätigen Gegner: Gewichtsverlauf und Gewicht bei Pass-Versuchen. */
function groundRun(style: StyleId, pos: GroundPosition, seed: number, ticks = 600) {
  const m = createMatch('boxing', style, seed);
  const ai = new AiController(seed * 11 + 9);
  const setup = () => {
    m.fighters[0].x = 640;
    m.fighters[1].x = 640;
    enterGround(m, 1, pos, -1);
  };
  setup();
  const weights: number[] = [];
  const atPass: number[] = [];
  for (let t = 0; t < ticks && !m.result; t++) {
    if (m.phase !== 'ground' || m.ground!.position !== pos || m.ground!.top !== 1) setup();
    stepMatch(m, [IDLE, ai.decide(m, 1)]);
    const g = m.ground;
    if (!g) continue;
    weights.push(g.weight);
    if (g.pending && g.pending.by === 1 && g.pending.kind === 'advance' && g.pending.frame === 1) atPass.push(g.weight);
  }
  return { weights, atPass };
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

describe('ki im griffkampf', () => {
  test('ki: pummelt im clinch', () => {
    let wrestler = 0;
    let controlled = 0;
    let inside = 0;
    for (let s = 1; s <= 4; s++) {
      wrestler += pummels('wrestling', s);
      // Seite 1 ist die KI: control +80 heißt, sie wird kontrolliert
      controlled += pummels('muaythai', s, 80);
      inside += pummels('muaythai', s, -80);
    }
    expect(wrestler).toBeGreaterThan(4);
    expect(controlled).toBeGreaterThan(inside);
  });

  test('ki: hält am boden gewicht', () => {
    const all: number[] = [];
    for (let s = 1; s <= 4; s++) all.push(...groundRun('wrestling', 'mount', s).weights);
    expect(mean(all)).toBeGreaterThan(POSITIONS.mount.settle + 10);
  });

  test('ki: wartet am boden auf vorteil', () => {
    const at: number[] = [];
    for (let s = 1; s <= 8; s++) at.push(...groundRun('bjj', 'halfGuard', s, 1200).atPass);
    expect(at.length).toBeGreaterThan(3);
    expect(mean(at)).toBeGreaterThan(POSITIONS.halfGuard.settle + 15);
  });

  test('ki: gleiche saat, gleiche eingaben → gleicher kampf', () => {
    const trace = (seed: number) => {
      const { m } = aiFight('wrestling', 'bjj', seed);
      return JSON.stringify({ r: m.result, s: m.score, c: m.cards, f: m.fighters.map((f) => [f.x, f.health, f.stamina]) });
    };
    expect(trace(21)).toBe(trace(21));
    expect(trace(22)).not.toBe(trace(21));
  });
});

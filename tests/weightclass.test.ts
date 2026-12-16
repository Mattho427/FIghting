import { describe, expect, test } from 'vitest';
import { AiController } from '../src/ai/ai';
import { frames, regenStamina } from '../src/sim/fighter';
import { createMatchFromDefs, stepMatch } from '../src/sim/match';
import { STYLES } from '../src/sim/styles';
import type { Match, StyleDef } from '../src/sim/types';
import { WEIGHT_CLASSES, classed } from '../src/sim/weightclass';

const MAX_TICKS = 3 * 7200 + 3 * 180 + 2000;

function fight(a: StyleDef, b: StyleDef, seed: number): Match {
  const m = createMatchFromDefs(a, b, seed);
  const ai = [new AiController(seed * 7 + 1), new AiController(seed * 13 + 5)];
  for (let t = 0; t < MAX_TICKS && !m.result; t++) stepMatch(m, [ai[0].decide(m, 0), ai[1].decide(m, 1)]);
  return m;
}

describe('gewichtsklassen', () => {
  test('drei klassen mit namen und kilo', () => {
    expect(WEIGHT_CLASSES.map((c) => [c.id, c.name, c.kg])).toEqual([
      ['light', 'LEICHT', 65],
      ['middle', 'MITTEL', 75],
      ['heavy', 'SCHWER', 88],
    ]);
  });

  test('classed setzt kilo, körperbau und körper, ohne das original zu ändern', () => {
    const box = STYLES.boxing!;
    const h = classed(box, 'heavy', true);
    expect(h.weightKg).toBe(88);
    expect(h.outfit.build).toBe(1);
    expect(h.outfit.body).toBe('f');
    expect(classed(box, 'light').outfit.build).toBeLessThan(0);
    expect(classed(box, 'middle').outfit.build).toBe(0);
    expect(classed(box, 'middle').outfit.body).toBeUndefined();
    expect(box.weightKg).toBeUndefined();
    expect(box.outfit.body).toBeUndefined();
  });

  test('schwer gegen leicht: mehr wucht, langsamer, weniger luft', () => {
    const m = createMatchFromDefs(classed(STYLES.boxing!, 'heavy'), classed(STYLES.boxing!, 'light'), 1);
    const [h, l] = m.fighters;
    expect(h.style.weightEdge).toBeCloseTo(0.15);
    expect(l.style.weightEdge).toBeCloseTo(-0.15);
    const mid = createMatchFromDefs(classed(STYLES.boxing!, 'middle'), classed(STYLES.boxing!, 'heavy'), 1);
    expect(mid.fighters[0].style.weightEdge).toBeCloseTo(-0.104);
    const plain = createMatchFromDefs(STYLES.boxing!, STYLES.boxing!, 1).fighters[0];
    expect(frames(h, 100)).toBeGreaterThan(frames(plain, 100));
    expect(frames(l, 100)).toBeLessThan(frames(plain, 100));
    for (const f of [h, l, plain]) f.stamina = 50;
    regenStamina(h);
    regenStamina(l);
    regenStamina(plain);
    expect(h.stamina - 50).toBeLessThan(plain.stamina - 50);
    expect(l.stamina - 50).toBeGreaterThan(plain.stamina - 50);
  });

  test('karriere-gewichtsvorteil bleibt, wenn keine klasse gesetzt ist', () => {
    const m = createMatchFromDefs({ ...STYLES.boxing!, weightEdge: 0.04 }, STYLES.judo!, 1);
    expect(m.fighters[0].style.weightEdge).toBe(0.04);
    expect(m.fighters[1].style.weightEdge).toBeUndefined();
  });

  test('mittel gegen mittel rechnet genau wie ohne klasse', () => {
    for (const seed of [3, 8]) {
      const a = fight(STYLES.karate!, STYLES.bjj!, seed);
      const b = fight(classed(STYLES.karate!, 'middle'), classed(STYLES.bjj!, 'middle'), seed);
      expect(b.tick).toBe(a.tick);
      expect(b.result).toEqual(a.result);
      expect(b.fighters.map((f) => f.health)).toEqual(a.fighters.map((f) => f.health));
    }
  }, 60000);

  test('ki: schwer schlägt leicht meistens, aber nicht immer', () => {
    let heavy = 0;
    const n = 16;
    for (let s = 1; s <= n; s++) {
      const hFirst = s % 2 === 0;
      const H = classed(STYLES.kickboxing!, 'heavy');
      const L = classed(STYLES.kickboxing!, 'light');
      const m = hFirst ? fight(H, L, s * 17) : fight(L, H, s * 17);
      const w = m.result!.winner;
      if (w !== null && m.fighters[w].style.weightKg === 88) heavy++;
    }
    expect(heavy / n).toBeGreaterThanOrEqual(0.6);
    expect(heavy / n).toBeLessThan(1);
  }, 120000);
});

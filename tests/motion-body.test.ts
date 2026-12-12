import { describe, expect, test } from 'vitest';
import { breathe, breathRate } from '../src/render/motion/body';
import { STANCES } from '../src/render/poses';

const base = STANCES.boxing;

function swing(stamina: number): { torso: number; y: number } {
  let torso = 0;
  let y = 0;
  for (let i = 0; i < 64; i++) {
    const p = breathe(base, (i / 64) * Math.PI * 2, stamina);
    torso = Math.max(torso, Math.abs(p.a.torso - base.a.torso));
    y = Math.max(y, Math.abs(p.y - base.y));
  }
  return { torso, y };
}

describe('atmung', () => {
  test('atmung: bei niedriger ausdauer schneller und tiefer', () => {
    const period = (s: number) => (Math.PI * 2) / breathRate(s);
    expect(period(100)).toBeGreaterThan(170);
    expect(period(100)).toBeLessThan(190);
    expect(period(0)).toBeGreaterThan(55);
    expect(period(0)).toBeLessThan(65);
    expect(period(20)).toBeLessThan(period(80));
    const calm = swing(100);
    const hard = swing(20);
    expect(hard.torso).toBeGreaterThan(calm.torso);
    expect(hard.y).toBeGreaterThan(calm.y);
    expect(calm.torso).toBeGreaterThanOrEqual(1);
    expect(swing(0).torso).toBeLessThanOrEqual(3);
    expect(calm.y).toBeGreaterThanOrEqual(1);
    expect(swing(0).y).toBeLessThanOrEqual(2.5);
  });

  test('müdigkeit: ab < 40 sinkt die deckung, bei 20 um ≥ 10°', () => {
    const fresh = breathe(base, 0, 100);
    const tired = breathe(base, 0, 20);
    expect(tired.a.uArmN - fresh.a.uArmN).toBeGreaterThanOrEqual(10);
    expect(tired.a.uArmF - fresh.a.uArmF).toBeGreaterThanOrEqual(10);
    expect(tired.a.head).toBeGreaterThan(fresh.a.head);
    // im Block keine Senkung
    expect(breathe(base, 0, 20, false).a.uArmN).toBeCloseTo(fresh.a.uArmN);
  });

  test('müdigkeit: ab 40 keine senkung', () => {
    for (const s of [40, 60, 100]) {
      const p = breathe(base, 0, s);
      expect(p.a.uArmN).toBeCloseTo(base.a.uArmN);
      expect(p.a.fArmF).toBeCloseTo(base.a.fArmF);
    }
  });
});

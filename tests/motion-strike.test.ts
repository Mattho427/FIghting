import { describe, expect, test } from 'vitest';
import { drivePx, strikeLimb, strikePose } from '../src/render/motion/strike';
import { STANCES, STRIKES } from '../src/render/poses';
import { SEGMENTS, type Pose } from '../src/render/skeleton';
import { FIGHT_STYLES, STYLES } from '../src/sim/styles';
import type { MoveDef } from '../src/sim/types';

const signed = (a: number, b: number) => (((b - a) % 360) + 540) % 360 - 180;
const diff = (a: number, b: number) => Math.abs(signed(a, b));

function all(fn: (base: Pose, hit: Pose, mv: MoveDef, name: string) => void) {
  for (const id of FIGHT_STYLES) {
    const s = STYLES[id]!;
    const base = STANCES[s.stance];
    for (const mv of Object.values(s.moves) as MoveDef[]) {
      if (!mv) continue;
      fn(base, STRIKES[mv.anim].hit(base), mv, `${id}:${mv.anim}`);
    }
  }
}
const total = (mv: MoveDef) => mv.startup + mv.active + mv.recovery;

describe('schlagphasen', () => {
  test('ausholen: bei 15 % startup geht das glied gegen die schlagrichtung (oder in die ausholhaltung), becken zurück', () => {
    all((base, hit, mv, name) => {
      const limb = strikeLimb(base, hit);
      const p = strikePose(base, mv, 0.15 * mv.startup, mv.startup, total(mv));
      expect(p.x, name).toBeLessThan(base.x);
      const chamber = STRIKES[mv.anim].chamber;
      if (chamber) {
        // Weg Richtung Ausholhaltung
        const ch = chamber(base);
        const cl = strikeLimb(base, ch);
        expect(diff(p.a[cl], ch.a[cl]), name).toBeLessThan(diff(base.a[cl], ch.a[cl]));
      } else {
        expect(Math.sign(signed(base.a[limb], p.a[limb])), name).toBe(-Math.sign(signed(base.a[limb], hit.a[limb])));
      }
    });
  });

  test('beschleunigen: das letzte zehntel des startups legt mehr weg zurück als das zehntel nach dem ausholen', () => {
    all((base, hit, mv, name) => {
      const limb = strikeLimb(base, hit);
      const at = (t: number) => strikePose(base, mv, t * mv.startup, mv.startup, total(mv)).a[limb];
      expect(diff(at(0.9), at(1)), name).toBeGreaterThan(diff(at(0.3), at(0.4)));
    });
  });

  test('treffer: frame = startup → genau die trefferhaltung (plus beckenvorschub)', () => {
    all((base, hit, mv, name) => {
      const p = strikePose(base, mv, mv.startup, mv.startup, total(mv));
      for (const k of SEGMENTS) expect(diff(p.a[k], hit.a[k]), `${name}:${k}`).toBeLessThan(1e-6);
      expect(p.x, name).toBeCloseTo(hit.x + drivePx(mv));
      expect(p.y, name).toBeCloseTo(hit.y);
    });
  });

  test('nachschwung: kurz nach dem aktiven teil liegt das becken weiter vorn als im treffer', () => {
    all((base, hit, mv, name) => {
      const p = strikePose(base, mv, mv.startup + mv.active + 1, mv.startup, total(mv));
      expect(p.x, name).toBeGreaterThan(hit.x + drivePx(mv));
    });
  });

  test('ende: frame = total → stance', () => {
    all((base, _hit, mv, name) => {
      const p = strikePose(base, mv, total(mv), mv.startup, total(mv));
      for (const k of SEGMENTS) expect(diff(p.a[k], base.a[k]), `${name}:${k}`).toBeLessThan(1e-6);
      expect(p.x).toBeCloseTo(base.x);
    });
  });
});

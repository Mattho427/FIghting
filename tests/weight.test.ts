import { describe, expect, test } from 'vitest';
import { Animator } from '../src/render/animator';
import { drivePx, strikePose } from '../src/render/motion/strike';
import { STANCES, STRIKES } from '../src/render/poses';
import { createMatch, stepMatch } from '../src/sim/match';
import { CROSS, JAB } from '../src/sim/styles/common';
import type { Match, MatchEvent } from '../src/sim/types';
import { IDLE, place } from './helpers';

const stance = STANCES.boxing;

describe('gewicht im schlag', () => {
  test('cross schiebt das becken weiter vor als der jab', () => {
    expect(drivePx(CROSS)).toBeGreaterThan(drivePx(JAB));
    const at = (mv: typeof JAB) => {
      const total = mv.startup + mv.active + mv.recovery;
      return strikePose(stance, mv, mv.startup, mv.startup, total).x - STRIKES[mv.anim].hit(stance).x;
    };
    expect(at(JAB)).toBeCloseTo(drivePx(JAB), 6);
    expect(at(CROSS)).toBeCloseTo(drivePx(CROSS), 6);
  });

  test('der jab bleibt bei 4 px', () => {
    expect(drivePx(JAB)).toBe(4);
  });
});

/** Gezeigter Anker minus Spielposition des Getroffenen über `n` Bilder nach einem Ereignis. */
function knock(ev: Partial<MatchEvent> & { type: MatchEvent['type'] }, opts: { clinch?: boolean; mirrored?: boolean } = {}, n = 60): number[] {
  const m: Match = createMatch('boxing', 'boxing', 3);
  const an = new Animator();
  if (opts.mirrored) place(m, 570, 500);
  else place(m, 500, 570);
  for (let i = 0; i < 3; i++) {
    stepMatch(m, [IDLE, IDLE]);
    an.update(m);
  }
  if (opts.clinch) m.phase = 'clinch';
  m.events = [{ side: 0, x: m.fighters[1].x, strike: 'punch', ...ev } as MatchEvent];
  const out: number[] = [];
  for (let t = 0; t < n; t++) {
    const f = an.update(m).find((g) => g.side === 1)!;
    out.push(f.ax - m.fighters[1].x);
    m.events = [];
  }
  return out;
}

const peak = (xs: number[]) => xs.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), 0);

describe('rückstoß beim treffer', () => {
  test('harter treffer schiebt den getroffenen sichtbar vom angreifer weg', () => {
    const xs = knock({ type: 'hit', strength: 12 });
    expect(peak(xs)).toBeGreaterThan(4);
    expect(Math.max(...xs.map(Math.abs))).toBeLessThanOrEqual(16);
  });

  test('gespiegelt: weg vom angreifer ist die andere richtung', () => {
    expect(peak(knock({ type: 'hit', strength: 12 }, { mirrored: true }))).toBeLessThan(-4);
  });

  test('stärker = weiter, geblockt weniger', () => {
    const hard = Math.abs(peak(knock({ type: 'hit', strength: 14 })));
    const soft = Math.abs(peak(knock({ type: 'hit', strength: 4 })));
    const blocked = Math.abs(peak(knock({ type: 'block', strength: 14 })));
    expect(hard).toBeGreaterThan(soft);
    expect(blocked).toBeLessThan(hard);
    expect(blocked).toBeGreaterThan(0);
  });

  test('nie mehr als 16 px, auch bei einer serie', () => {
    const m: Match = createMatch('boxing', 'boxing', 3);
    const an = new Animator();
    place(m, 500, 570);
    let most = 0;
    for (let t = 0; t < 40; t++) {
      m.events = t % 4 === 0 ? [{ type: 'hit', side: 0, x: 570, strength: 25, strike: 'punch' } as MatchEvent] : [];
      const f = an.update(m).find((g) => g.side === 1)!;
      most = Math.max(most, Math.abs(f.ax - m.fighters[1].x));
    }
    expect(most).toBeLessThanOrEqual(16);
  });

  test('federt zurück: nach 40 bildern unter 0,5 px', () => {
    const xs = knock({ type: 'hit', strength: 14 });
    expect(Math.abs(xs[40])).toBeLessThan(0.5);
  });

  test('nicht im clinch', () => {
    const xs = knock({ type: 'hit', strength: 14 }, { clinch: true });
    expect(Math.max(...xs.map(Math.abs))).toBeLessThan(0.01);
  });
});

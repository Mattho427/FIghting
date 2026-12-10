import { describe, expect, test } from 'vitest';
import { emptyButtons, makeIntent } from '../src/core/input';
import { createDrill } from '../src/drills/core';
import { stars, type DrillId } from '../src/drills/types';
import { scaleStyle } from '../src/sim/scale';
import { STYLES } from '../src/sim/styles';
import type { StyleId } from '../src/sim/types';
import { idleBot, LINES, mashBot, perfectBot, runDrill } from './drillbot';

const MAX = 20000;
const CASES: [DrillId, StyleId][] = [
  ['pads', 'boxing'],
  ['evade', 'boxing'],
  ['kickPads', 'kickboxing'],
  ['counter', 'kickboxing'],
  ['thaiPads', 'muaythai'],
  ['inout', 'karate'],
  ['counterKick', 'karate'],
];

/** Spieler mit Startwerten (45 %) gegen den vollen Gym-Partner. */
function make(id: DrillId, style: StyleId, seed = 7) {
  return createDrill(id, scaleStyle(STYLES[style], 0.45), STYLES[style], seed, LINES);
}

test('sterne: grenzen 0.9 / 0.7 / 0.5 / 0.3', () => {
  expect([1, 0.9, 0.89, 0.7, 0.5, 0.3, 0.29, 0].map(stars)).toEqual([5, 5, 4, 4, 3, 2, 1, 1]);
});

for (const [id, style] of CASES) {
  describe(id, () => {
    test(`${id}: perfekter bot bekommt 5 sterne`, () => {
      for (const seed of [1, 7, 42]) {
        const d = make(id, style, seed);
        const r = runDrill(d, perfectBot(), MAX);
        expect(d.done).toBe(true);
        expect(r.quality, `seed ${seed}: ${JSON.stringify(r)}`).toBeGreaterThanOrEqual(0.9);
        expect(r.stars).toBe(5);
      }
    });

    test(`${id}: nichtstun gibt 1 stern und endet`, () => {
      const d = make(id, style);
      const r = runDrill(d, idleBot(), MAX);
      expect(d.done).toBe(true);
      expect(r.stars).toBe(1);
    });

    test(`${id}: hämmern gibt höchstens 2 sterne`, () => {
      const d = make(id, style);
      const r = runDrill(d, mashBot(), MAX);
      expect(d.done).toBe(true);
      expect(r.stars).toBeLessThanOrEqual(2);
    });

    test(`${id}: gleicher seed, gleiche eingaben, gleiches ergebnis`, () => {
      const a = make(id, style, 11);
      const b = make(id, style, 11);
      const ra = runDrill(a, perfectBot(), MAX);
      const rb = runDrill(b, perfectBot(), MAX);
      expect(ra).toEqual(rb);
      expect(a.tick).toBe(b.tick);
      expect(a.match.fighters[0].x).toBe(b.match.fighters[0].x);
    });
  });
}

test('inout: wer drin stehen bleibt, kassiert einen konter, wer sauber rein und raus geht, nicht', () => {
  const d = make('inout', 'karate');
  let prev = emptyButtons();
  let hitAt = -1;
  for (let i = 0; i < 600 && hitAt < 0; i++) {
    const me = d.match.fighters[0];
    const opp = d.match.fighters[1];
    const now = { ...emptyButtons(), [opp.x >= me.x ? 'right' : 'left']: Math.abs(opp.x - me.x) > 100 };
    d.step(makeIntent(prev, now));
    prev = now;
    if (me.action.kind === 'hitstun') hitAt = d.tick;
  }
  expect(hitAt, 'der partner muss kontern').toBeGreaterThan(0);
  const r = runDrill(make('inout', 'karate'), perfectBot(), MAX);
  expect(r.misses).toBe(0);
});

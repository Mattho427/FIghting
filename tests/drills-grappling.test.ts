import { describe, expect, test } from 'vitest';
import { createDrill } from '../src/drills/core';
import type { DrillId } from '../src/drills/types';
import { availableSub } from '../src/sim/ground';
import { scaleStyle } from '../src/sim/scale';
import { STYLES } from '../src/sim/styles';
import type { StyleId } from '../src/sim/types';
import { idleBot, LINES, mashBot, perfectBot, runDrill } from './drillbot';

const MAX = 20000;
const CASES: [DrillId, StyleId][] = [
  ['clinchKnees', 'muaythai'],
  ['throws', 'judo'],
  ['shootTiming', 'wrestling'],
  ['sprawl', 'wrestling'],
  ['positions', 'bjj'],
  ['osaekomi', 'judo'],
  ['subChain', 'bjj'],
];

/** Spieler mit Startwerten (45 %) gegen den vollen Gym-Partner. */
function make(id: DrillId, style: StyleId, seed = 7) {
  return createDrill(id, scaleStyle(STYLES[style], 0.45), STYLES[style], seed, LINES);
}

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
    });
  });
}

test('subChain: ohne gelernte submission gibt es die kimura aus side control', () => {
  const boxer = scaleStyle(STYLES.boxing, 0.45);
  expect(boxer.submissions).toEqual([]);
  const d = createDrill('subChain', boxer, STYLES.bjj, 3, LINES);
  const r = runDrill(d, perfectBot(), MAX);
  expect(r.hits).toBeGreaterThanOrEqual(4);
  expect(r.stars).toBeGreaterThanOrEqual(4);
});

test('subChain: jede angesagte submission ist aus ihrer position wirklich möglich', () => {
  const d = make('subChain', 'bjj', 5);
  const seen = new Set<string>();
  const bot = perfectBot();
  while (!d.done && d.tick < MAX) {
    const g = d.match.ground;
    if (d.call?.key === 'kick' && g && d.match.phase === 'ground') {
      const me = d.match.fighters[0];
      expect(availableSub(me, g.position, g.top === 0, !!d.call.down), `${g.position} top=${g.top === 0}`).not.toBeNull();
      seen.add(`${g.position}/${g.top === 0}`);
    }
    d.step(bot(d));
  }
  expect(seen.size).toBeGreaterThanOrEqual(3);
});

test('shootTiming: clinch statt shoot ist ein fehlversuch, jeder jab zählt', () => {
  const d = make('shootTiming', 'wrestling', 3);
  let prevGrab = false;
  const r = runDrill(d, (dd) => {
    // auf jede Ansage I ohne ↓ (Clinch statt Shoot)
    const grab = !!dd.call && dd.tick >= dd.call.opensAt && !prevGrab;
    prevGrab = grab;
    return { held: { left: false, right: false, up: false, down: false, light: false, heavy: false, kick: false, block: false, grab }, pressed: { left: false, right: false, up: false, down: false, light: false, heavy: false, kick: false, block: false, grab } };
  }, MAX);
  expect(d.done).toBe(true);
  expect(r.hits).toBe(0);
  expect(r.misses).toBe(10);
});

test('positions: leertaste vor der zone zählt nicht', () => {
  const d = make('positions', 'bjj', 7);
  let last = -1;
  const r = runDrill(d, (dd) => {
    const p = dd.match.ground?.pending;
    const press = !!p && p.by === 1 && p.frame === 1 && last !== dd.tick - 1;
    if (press) last = dd.tick;
    const b = { left: false, right: false, up: false, down: false, light: false, heavy: false, kick: false, block: press, grab: false };
    return { held: b, pressed: b };
  }, MAX);
  expect(r.stars).toBeLessThanOrEqual(2);
});

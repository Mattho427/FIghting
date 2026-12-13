import { describe, expect, test } from 'vitest';
import { GROUND_IDLE_STANDUP } from '../src/sim/constants';
import { POSITIONS, actionWindow, advantageOf, enterGround, groundSuccessChance } from '../src/sim/ground';
import { createMatch } from '../src/sim/match';
import type { GroundPosition, Match, Side, StyleId } from '../src/sim/types';
import { IDLE, intent, run, seedWhere, tap } from './helpers';

function groundMatch(a: StyleId, b: StyleId, top: Side, pos: GroundPosition): Match {
  const m = createMatch(a, b, 1);
  m.fighters[0].x = 640;
  m.fighters[1].x = 640;
  enterGround(m, top, pos, 1);
  run(m, 25);
  return m;
}

const HOLD = intent({ right: true });
const rate = (stat: number) => 0.9 * (0.5 + stat / 100);

describe('boden: gewicht verlagern', () => {
  test('boden: grundwerte je position', () => {
    expect(POSITIONS.closedGuard.settle).toBe(-30);
    expect(POSITIONS.halfGuard.settle).toBe(-10);
    expect(POSITIONS.sideControl.settle).toBe(20);
    expect(POSITIONS.mount.settle).toBe(30);
    expect(POSITIONS.backControl.settle).toBe(30);
    const m = createMatch('wrestling', 'boxing', 1);
    enterGround(m, 0, 'halfGuard', 1);
    expect(m.ground!.weight).toBe(-10);
  });

  test('boden: oben a/d halten baut druck auf', () => {
    const m = groundMatch('wrestling', 'boxing', 0, 'halfGuard');
    const w0 = m.ground!.weight;
    run(m, 10, HOLD);
    expect(m.ground!.weight).toBeCloseTo(w0 + 10 * rate(m.fighters[0].style.stats.groundOffense), 6);
    run(m, 400, intent({ left: true }));
    expect(m.ground!.weight).toBe(100);
  });

  test('boden: unten a/d halten schafft raum', () => {
    const m = groundMatch('wrestling', 'bjj', 0, 'sideControl');
    const w0 = m.ground!.weight;
    run(m, 10, IDLE, HOLD);
    expect(m.ground!.weight).toBeCloseTo(w0 - 10 * rate(m.fighters[1].style.stats.groundDefense), 6);
    run(m, 400, IDLE, HOLD);
    expect(m.ground!.weight).toBe(-100);
  });

  test('boden: halten beide, verrechnet es sich', () => {
    const m = groundMatch('wrestling', 'bjj', 0, 'halfGuard');
    const w0 = m.ground!.weight;
    run(m, 10, HOLD, HOLD);
    const net = rate(m.fighters[0].style.stats.groundOffense) - rate(m.fighters[1].style.stats.groundDefense);
    expect(m.ground!.weight).toBeCloseTo(w0 + 10 * net, 6);
  });

  test('boden: ohne eingabe läuft weight zum grundwert', () => {
    const m = groundMatch('wrestling', 'boxing', 0, 'mount');
    m.ground!.weight = 90;
    run(m, 10);
    expect(m.ground!.weight).toBeCloseTo(87, 6);
    run(m, 400);
    expect(m.ground!.weight).toBe(30);
  });

  test('boden: halten kostet ausdauer', () => {
    // wer hält, zahlt 0,02 je Tick (die Erholung läuft weiter)
    const m = groundMatch('wrestling', 'wrestling', 0, 'mount');
    for (const f of m.fighters) f.stamina = 60;
    run(m, 100, HOLD);
    expect(m.fighters[0].stamina).toBeLessThan(m.fighters[1].stamina - 1.5);
  });

  test('boden: vorteil hebt die chance, nachteil senkt sie', () => {
    const m = createMatch('wrestling', 'wrestling', 1);
    const [a, d] = m.fighters;
    const diff = a.style.stats.groundOffense - d.style.stats.groundDefense;
    const free = (adv: number) => Math.min(0.98, Math.max(0.3, 0.66 + diff / 300 + 0.3 * adv));
    const held = (adv: number) => Math.min(0.35, Math.max(0.02, 0.05 + diff / 250 + 0.1 * adv));
    for (const adv of [-1, -0.5, 0, 0.5, 1]) {
      expect(groundSuccessChance('advance', a, d, false, true, adv)).toBeCloseTo(free(adv), 6);
      expect(groundSuccessChance('advance', a, d, true, true, adv)).toBeCloseTo(held(adv), 6);
    }
    expect(groundSuccessChance('advance', a, d, false, true, 1)).toBeGreaterThan(groundSuccessChance('advance', a, d, false, true, -1) + 0.5);
    const b = createMatch('bjj', 'boxing', 1);
    expect(groundSuccessChance('advance', b.fighters[0], b.fighters[1], false, true, 1)).toBe(0.98);
    expect(groundSuccessChance('advance', b.fighters[1], b.fighters[0], false, true, -1)).toBe(0.3);
  });

  test('boden: mit vorteil ist das fenster kürzer, mindestens 12', () => {
    const m = createMatch('wrestling', 'wrestling', 1);
    const [a, d] = m.fighters;
    const base = actionWindow('advance', a, d, true, 0);
    expect(actionWindow('advance', a, d, true, -1)).toBe(base);
    expect(actionWindow('advance', a, d, true, 1)).toBe(Math.max(12, Math.round(base * 0.75)));
    const b = createMatch('bjj', 'boxing', 1);
    expect(actionWindow('advance', b.fighters[0], b.fighters[1], true, 1)).toBeGreaterThanOrEqual(12);
  });

  test('boden: vorteil aus der eigenen rolle', () => {
    const m = groundMatch('wrestling', 'boxing', 0, 'mount');
    m.ground!.weight = 40;
    expect(advantageOf(m.ground!, 0)).toBeCloseTo(0.4);
    expect(advantageOf(m.ground!, 1)).toBeCloseTo(-0.4);
  });

  test('boden: nach pass, sweep und befreien springt weight auf den grundwert der neuen position', () => {
    // Pass: Guard → Half Guard
    const pass = groundMatch('bjj', 'boxing', 0, 'closedGuard');
    pass.ground!.weight = 90;
    pass.rng.seed = seedWhere(true);
    run(pass, 70, tap({ grab: true }));
    expect(pass.ground!.position).toBe('halfGuard');
    expect(pass.ground!.weight).toBeCloseTo(-10, 0);
    // Sweep: unten (Seite 1) kommt nach oben, Vorteil zählt aus der neuen Rolle
    const sw = groundMatch('boxing', 'bjj', 0, 'closedGuard');
    sw.ground!.weight = -90;
    sw.rng.seed = seedWhere(true);
    run(sw, 70, IDLE, tap({ grab: true }));
    expect(sw.ground!.top).toBe(1);
    expect(sw.ground!.position).toBe('mount');
    expect(sw.ground!.weight).toBeCloseTo(30, 0);
    expect(advantageOf(sw.ground!, 1)).toBeGreaterThan(0.25);
    // Befreien: Side Control → Half Guard
    const esc = groundMatch('boxing', 'bjj', 0, 'sideControl');
    esc.ground!.weight = -90;
    esc.rng.seed = seedWhere(true);
    run(esc, 70, IDLE, tap({ grab: true }));
    expect(esc.ground!.position).toBe('halfGuard');
    expect(esc.ground!.weight).toBeCloseTo(-10, 0);
  });

  test('boden: nach dem befreien aus einer submission gilt der grundwert der neuen position', () => {
    const m = groundMatch('bjj', 'boxing', 0, 'mount');
    m.ground!.weight = 95;
    m.rng.seed = seedWhere(true);
    run(m, 40, tap({ kick: true }));
    expect(m.phase).toBe('submission');
    m.submission!.progress = 1;
    run(m, 3, IDLE, (t) => (t === 0 ? intent({}, { light: true }) : IDLE));
    expect(m.phase).toBe('ground');
    expect(m.ground!.position).toBe('closedGuard');
    expect(m.ground!.weight).toBeCloseTo(POSITIONS.closedGuard.settle, 0);
  });

  test('boden: bodenschläge mit druck härter', () => {
    const loss = (weight: number) => {
      const m = groundMatch('wrestling', 'boxing', 0, 'mount');
      m.ground!.weight = weight;
      run(m, 1, tap({ heavy: true }));
      m.ground!.weight = weight;
      run(m, 40);
      return 100 - m.fighters[1].health;
    };
    expect(loss(100)).toBeGreaterThan(loss(0));
    expect(loss(0)).toBeGreaterThan(loss(-100));
  });

  test('boden: nur halten – der ringrichter holt hoch', () => {
    const m = groundMatch('wrestling', 'boxing', 0, 'mount');
    const ev = run(m, GROUND_IDLE_STANDUP + 5, HOLD, HOLD);
    expect(ev.some((e) => e.type === 'refStandup')).toBe(true);
  });
});

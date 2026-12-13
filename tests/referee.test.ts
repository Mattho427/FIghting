import { describe, expect, test } from 'vitest';
import { Referee, refereeTarget } from '../src/render/referee';
import { ARENA_LEFT, KNOCKDOWN_TICKS } from '../src/sim/constants';
import { createMatch } from '../src/sim/match';
import { DOCTOR_STOP, endMatch } from '../src/sim/outcome';
import type { Match } from '../src/sim/types';
import { FightScreen, quickSetup } from '../src/ui/screens';
import { fakeCtx } from './fakecanvas';

const NONE = { lastBreak: -9999, getUp: -9999, overTicks: 0 };

function at(a: number, b: number): Match {
  const m = createMatch('boxing', 'kickboxing', 5);
  m.fighters[0].x = a;
  m.fighters[1].x = b;
  m.tick = 1000;
  return m;
}

describe('ringrichter', () => {
  test('ringrichter: steht in der mitte', () => {
    const t = refereeTarget(at(500, 700), NONE);
    expect(t.x).toBe(600);
    expect(t.gesture).toBe('idle');
    expect(t.count).toBe(0);
  });

  test('ringrichter: zählt im niederschlag beim niedergeschlagenen bis 8', () => {
    const m = at(500, 700);
    m.phase = 'knockdown';
    m.knockdown = { downed: 1, ticks: 0 };
    const first = refereeTarget(m, NONE);
    expect(first.gesture).toBe('count');
    expect(first.count).toBe(1);
    expect(first.side).toBe(1);
    expect(Math.abs(first.x - 700)).toBeLessThan(Math.abs(first.x - 500));
    m.knockdown.ticks = Math.ceil(KNOCKDOWN_TICKS / 8) * 3;
    expect(refereeTarget(m, NONE).count).toBe(4);
    m.knockdown.ticks = KNOCKDOWN_TICKS * 2;
    expect(refereeTarget(m, NONE).count).toBe(8);
  });

  test('ringrichter: trennt nach refBreak', () => {
    const m = at(560, 640);
    expect(refereeTarget(m, { ...NONE, lastBreak: 990 }).gesture).toBe('separate');
    expect(refereeTarget(m, { ...NONE, lastBreak: 950 }).gesture).toBe('idle');
    // über die Ereignisse: update merkt sich den Tick
    const r = new Referee();
    m.events.push({ type: 'refBreak', text: 'RINGRICHTER: TRENNEN!' });
    r.update(m);
    expect(r.target.gesture).toBe('separate');
  });

  test('ringrichter: nach dem aufstehen "box!"', () => {
    const m = at(500, 700);
    expect(refereeTarget(m, { ...NONE, getUp: 990 }).gesture).toBe('boxOn');
    const r = new Referee();
    m.events.push({ type: 'getUp', side: 1, x: 700, text: 'WIEDER AUF DEN BEINEN' });
    r.update(m);
    expect(r.label()).toBe('BOX!');
  });

  test('ringrichter: am boden schaut er zu', () => {
    const m = at(600, 600);
    m.phase = 'ground';
    m.ground = { position: 'mount', top: 0, anchorX: 620, dir: 1, pending: null, strike: null, cooldown: [0, 0], idleTicks: 0, changedAt: 0, weight: 30 };
    const t = refereeTarget(m, NONE);
    expect(t.gesture).toBe('watch');
    expect(t.x).toBe(620);
  });

  test('ringrichter: winkt bei k.o. ab, hebt danach die hand des siegers', () => {
    const m = at(500, 700);
    endMatch(m, 0, 'KO', 'Niedergeschlagen');
    const wave = refereeTarget(m, { ...NONE, overTicks: 10 });
    expect(wave.gesture).toBe('waveOff');
    const raise = refereeTarget(m, { ...NONE, overTicks: 120 });
    expect(raise.gesture).toBe('raise');
    expect(raise.side).toBe(0);
    expect(Math.abs(raise.x - 500)).toBeLessThan(Math.abs(raise.x - 700));
  });

  test('ringrichter: punktsieg hebt sofort die hand', () => {
    const m = at(500, 700);
    endMatch(m, 1, 'Entscheidung', 'einstimmig 30:27, 30:27, 30:27');
    const t = refereeTarget(m, { ...NONE, overTicks: 5 });
    expect(t.gesture).toBe('raise');
    expect(t.side).toBe(1);
  });

  test('ringrichter: hebt bei unentschieden beide hände', () => {
    const m = at(500, 700);
    endMatch(m, null, 'Unentschieden', 'einstimmig unentschieden 28:28, 28:28, 28:28');
    const t = refereeTarget(m, { ...NONE, overTicks: 200 });
    expect(t.gesture).toBe('raiseBoth');
    expect(t.x).toBe(600);
  });

  test('ringrichter: in der rundenpause am rand', () => {
    const m = at(500, 700);
    m.phase = 'roundBreak';
    const t = refereeTarget(m, NONE);
    expect(t.x).toBe(ARENA_LEFT + 60);
    expect(t.gesture).toBe('idle');
  });

  test('ringrichter: arzt-abbruch in der pause: winkt ab', () => {
    const m = at(400, 800);
    m.phase = 'roundBreak';
    endMatch(m, 0, 'TKO', DOCTOR_STOP);
    const t = refereeTarget(m, { ...NONE, overTicks: 1 });
    expect(t.gesture).toBe('waveOff');
    expect(t.x).toBeGreaterThan(ARENA_LEFT + 60);
  });

  test('ringrichter: geht höchstens 3,5 px je tick', () => {
    const m = at(500, 700);
    const r = new Referee();
    r.update(m);
    const x0 = r.x;
    m.phase = 'roundBreak';
    for (let i = 0; i < 10; i++) {
      const before = r.x;
      r.update(m);
      expect(Math.abs(r.x - before)).toBeLessThanOrEqual(3.5 + 1e-9);
    }
    expect(r.x).toBeCloseTo(x0 - 35, 6);
  });

  test('ringrichter: wird gezeichnet und zeigt die zählzahl', () => {
    const m = at(500, 700);
    m.phase = 'knockdown';
    m.knockdown = { downed: 1, ticks: 40 };
    const r = new Referee();
    r.update(m);
    expect(r.label()).toBe(String(1 + Math.floor(40 / (KNOCKDOWN_TICKS / 8))));
    const f = fakeCtx();
    r.draw(f.ctx);
    expect(f.draws()).toBeGreaterThan(20);
  });

  test('ringrichter: kein ringrichter mit szene oder im sparring', () => {
    expect(new FightScreen(quickSetup('boxing', 'judo', 2)).referee).not.toBeNull();
    const scene = new FightScreen({ ...quickSetup('boxing', 'judo', 2), scene: () => {} });
    expect(scene.referee).toBeNull();
    const spar = new FightScreen({ ...quickSetup('boxing', 'judo', 2), mode: 'sparring' });
    expect(spar.referee).toBeNull();
    const f = fakeCtx();
    scene.draw(f.ctx);
    spar.draw(f.ctx);
  });
});

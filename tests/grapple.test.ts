import { createMatch } from '../src/sim/match';
import { clinchBreakHold, sprawlWindow } from '../src/sim/grapple';
import { ARENA_LEFT, ARENA_RIGHT } from '../src/sim/constants';
import type { Fighter, Match } from '../src/sim/types';
import { IDLE, intent, place, run, seedWhere, tap } from './helpers';

function intoClinch(m: Match) {
  place(m, 500, 570);
  run(m, 20, tap({ grab: true }));
  expect(m.phase).toBe('clinch');
}

describe('takedown und clinch', () => {
  test('shoot ohne sprawl landet am boden', () => {
    const m = createMatch('bjj', 'boxing', 1);
    place(m, 500, 590);
    m.rng.seed = seedWhere(true);
    run(m, 40, tap({ grab: true }, { down: true }));
    expect(m.phase).toBe('ground');
    expect(m.ground?.position).toBe('halfGuard');
    expect(m.ground?.top).toBe(0);
  });

  test('shoot taucht unter einem hohen schlag durch', () => {
    const m = createMatch('wrestling', 'boxing', 1);
    place(m, 500, 590);
    m.rng.seed = seedWhere(true);
    const ev = run(m, 40, tap({ grab: true }, { down: true }), tap({ heavy: true }));
    expect(ev.some((e) => e.type === 'whiff' && e.side === 1)).toBe(true);
    expect(m.fighters[0].health).toBe(100);
    expect(m.phase).toBe('ground');
  });

  test('ein körperhaken trifft den shoot trotzdem', () => {
    const m = createMatch('wrestling', 'boxing', 1);
    place(m, 500, 590);
    run(m, 40, tap({ grab: true }, { down: true }), tap({ heavy: true }, { down: true }));
    expect(m.fighters[0].health).toBeLessThan(100);
  });

  test('rechtzeitiger sprawl stoppt shoot', () => {
    const m = createMatch('bjj', 'boxing', 1);
    place(m, 500, 590);
    m.rng.seed = seedWhere(false);
    const ev = run(m, 30, tap({ grab: true }, { down: true }), (t) => (t === 10 ? intent({}, { block: true }) : IDLE));
    expect(ev.some((e) => e.type === 'sprawl')).toBe(true);
    expect(m.phase).toBe('distance');
    expect(m.fighters[0].action.kind).toBe('stumble');
  });

  test('shoot ins leere verfehlt', () => {
    const m = createMatch('bjj', 'boxing', 1);
    place(m, 300, 700);
    run(m, 30, tap({ grab: true }, { down: true }));
    expect(m.phase).toBe('distance');
  });

  test('takedown am rand bleibt in der arena', () => {
    const m = createMatch('bjj', 'boxing', 1);
    place(m, ARENA_RIGHT - 80, ARENA_RIGHT);
    m.rng.seed = seedWhere(true);
    run(m, 40, tap({ grab: true }, { down: true }));
    expect(m.phase).toBe('ground');
    expect(m.ground!.anchorX).toBeLessThanOrEqual(ARENA_RIGHT - 60);
    expect(m.ground!.anchorX).toBeGreaterThanOrEqual(ARENA_LEFT + 60);
  });

  test('clinch-versuch in reichweite führt in den clinch', () => {
    const m = createMatch('boxing', 'bjj', 1);
    intoClinch(m);
  });

  test('takedown aus dem clinch landet in der position laut daten', () => {
    const m = createMatch('bjj', 'boxing', 1);
    intoClinch(m);
    m.rng.seed = seedWhere(true);
    run(m, 30, tap({ grab: true }));
    expect(m.phase).toBe('ground');
    expect(m.ground?.position).toBe('halfGuard');
    expect(m.ground?.top).toBe(0);
  });

  test('judo-hüftwurf aus dem clinch landet in side control und macht schaden', () => {
    const m = createMatch('judo', 'boxing', 1);
    intoClinch(m);
    m.rng.seed = seedWhere(true);
    const ev = run(m, 30, tap({ grab: true }));
    expect(ev.some((e) => e.type === 'throw')).toBe(true);
    expect(m.phase).toBe('ground');
    expect(m.ground?.position).toBe('sideControl');
    expect(m.ground?.top).toBe(0);
    expect(m.fighters[1].health).toBeLessThan(100);
  });

  test('bjj zieht guard und liegt unten', () => {
    const m = createMatch('bjj', 'boxing', 1);
    intoClinch(m);
    const ev = run(m, 30, tap({ grab: true }, { down: true }));
    expect(ev.some((e) => e.type === 'pullGuard')).toBe(true);
    expect(m.phase).toBe('ground');
    expect(m.ground?.position).toBe('closedGuard');
    expect(m.ground?.top).toBe(1);
  });

  test('boxer kann keine guard ziehen', () => {
    const m = createMatch('boxing', 'bjj', 1);
    intoClinch(m);
    run(m, 30, tap({ grab: true }, { down: true }));
    expect(m.ground?.top).not.toBe(1);
  });

  test('knie im clinch trifft', () => {
    const m = createMatch('boxing', 'bjj', 1);
    intoClinch(m);
    run(m, 30, tap({ kick: true }));
    expect(m.fighters[1].health).toBeLessThan(100);
  });

  test('weg drücken löst den clinch', () => {
    const m = createMatch('boxing', 'bjj', 1);
    intoClinch(m);
    const ev = run(m, 40, intent({ left: true }));
    expect(ev.some((e) => e.type === 'breakClinch')).toBe(true);
    expect(m.phase).toBe('distance');
    expect(m.fighters[1].x - m.fighters[0].x).toBeGreaterThanOrEqual(100);
  });

  test('clinch-spezialist ist schwerer zu lösen', () => {
    const m = createMatch('kickboxing', 'muaythai', 1);
    intoClinch(m);
    run(m, 35, intent({ left: true }));
    expect(m.phase).toBe('clinch');
    const ev = run(m, 20, intent({ left: true }));
    expect(ev.some((e) => e.type === 'breakClinch')).toBe(true);
    expect(m.phase).toBe('distance');
  });

  test('ringrichter trennt untätigen clinch nach 360 ticks', () => {
    const m = createMatch('boxing', 'bjj', 1);
    intoClinch(m);
    const ev = run(m, 370);
    expect(ev.some((e) => e.type === 'refBreak')).toBe(true);
    expect(m.phase).toBe('distance');
  });

  test('beide greifen gleichzeitig: genau ein clinch, kein fehler', () => {
    const m = createMatch('boxing', 'bjj', 1);
    place(m, 500, 570);
    const ev = run(m, 30, tap({ grab: true }), tap({ grab: true }));
    expect(m.phase).toBe('clinch');
    expect(ev.filter((e) => e.type === 'clinch').length).toBe(1);
  });
  test('zum gegner laufen + I startet den shoot', () => {
    const m = createMatch('wrestling', 'boxing', 1);
    place(m, 560, 640);
    run(m, 1, tap({ grab: true }, { right: true }));
    expect(m.fighters[0].action).toMatchObject({ kind: 'grapple', grapple: 'shoot' });
  });

  test('I ohne laufen greift zum clinch', () => {
    const m = createMatch('wrestling', 'boxing', 1);
    place(m, 560, 640);
    run(m, 1, tap({ grab: true }));
    expect(m.fighters[0].action).toMatchObject({ kind: 'grapple', grapple: 'clinchEntry' });
  });

  test('rückwärts laufen + I greift zum clinch, kein shoot', () => {
    const m = createMatch('wrestling', 'boxing', 1);
    place(m, 560, 640);
    run(m, 1, tap({ grab: true }, { left: true }));
    expect(m.fighters[0].action).toMatchObject({ kind: 'grapple', grapple: 'clinchEntry' });
  });

  test('sprawl-fenster: 18 ticks ohne, 28 mit voller takedown-abwehr', () => {
    const base = createMatch('boxing', 'boxing', 1).fighters[1];
    const withTd = (td: number): Fighter => ({ ...base, style: { ...base.style, stats: { ...base.style.stats, tdDefense: td } } });
    expect(sprawlWindow(withTd(0))).toBe(18);
    expect(sprawlWindow(withTd(100))).toBe(28);
  });

  test('↑ halten löst den clinch', () => {
    const m = createMatch('boxing', 'bjj', 1);
    intoClinch(m);
    run(m, clinchBreakHold(m.fighters[0], m.fighters[1]) + 2, intent({ up: true }));
    expect(m.phase).toBe('distance');
  });
});

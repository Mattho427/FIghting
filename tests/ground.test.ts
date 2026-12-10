import { createMatch } from '../src/sim/match';
import { availableSub, enterGround } from '../src/sim/ground';
import { ARENA_LEFT, ARENA_RIGHT } from '../src/sim/constants';
import type { GroundPosition, Match, Side, StyleId } from '../src/sim/types';
import { IDLE, intent, run, seedWhere, tap } from './helpers';

function groundMatch(a: StyleId, b: StyleId, top: Side, pos: GroundPosition, anchor = 640): Match {
  const m = createMatch(a, b, 1);
  m.fighters[0].x = anchor;
  m.fighters[1].x = anchor;
  enterGround(m, top, pos, 1);
  run(m, 25); // Startpause abwarten
  return m;
}

describe('boden', () => {
  test('advance-kette guard bis back', () => {
    const m = groundMatch('bjj', 'boxing', 0, 'closedGuard');
    const seen: GroundPosition[] = [];
    for (let k = 0; k < 4; k++) {
      m.rng.seed = seedWhere(true);
      run(m, 70, tap({ grab: true }, { right: true }));
      seen.push(m.ground!.position);
    }
    expect(seen).toEqual(['halfGuard', 'sideControl', 'mount', 'backControl']);
    expect(m.ground!.top).toBe(0);
  });

  test('richtige abwehrseite stoppt den pass', () => {
    const m = groundMatch('boxing', 'bjj', 0, 'closedGuard');
    m.rng.seed = seedWhere(false);
    const ev = run(m, 70, tap({ grab: true }, { right: true }), (t) => (t === 5 ? intent({ right: true }, { block: true }) : IDLE));
    expect(ev.some((e) => e.type === 'defended')).toBe(true);
    expect(m.ground!.position).toBe('closedGuard');
  });

  test('falsche seite lässt pass durch', () => {
    const m = groundMatch('boxing', 'bjj', 0, 'closedGuard');
    m.rng.seed = seedWhere(true);
    run(m, 70, tap({ grab: true }, { right: true }), (t) => (t === 5 ? intent({ left: true }, { block: true }) : IDLE));
    expect(m.ground!.position).toBe('halfGuard');
  });

  test('sweep dreht oben und unten', () => {
    const m = groundMatch('boxing', 'bjj', 0, 'closedGuard');
    m.rng.seed = seedWhere(true);
    const ev = run(m, 70, IDLE, tap({ grab: true }, { left: true }));
    expect(ev.some((e) => e.type === 'sweep')).toBe(true);
    expect(m.ground!.top).toBe(1);
    expect(m.ground!.position).toBe('mount');
  });

  test('escape aus dem mount führt in die half guard', () => {
    const m = groundMatch('bjj', 'boxing', 1, 'mount');
    m.rng.seed = seedWhere(true);
    run(m, 70, tap({ grab: true }, { left: true }));
    expect(m.ground!.position).toBe('halfGuard');
    expect(m.ground!.top).toBe(1);
  });

  test('aufstehen bringt beide in distanz innerhalb der arena', () => {
    for (const anchor of [ARENA_LEFT, ARENA_RIGHT]) {
      const m = groundMatch('bjj', 'boxing', 0, 'closedGuard', anchor);
      m.rng.seed = seedWhere(true);
      const ev = run(m, 70, IDLE, (t) => (t === 0 ? intent({ up: true, left: true }, { grab: true }) : IDLE));
      expect(ev.some((e) => e.type === 'standup')).toBe(true);
      expect(m.phase).toBe('distance');
      for (const f of m.fighters) {
        expect(f.x).toBeGreaterThanOrEqual(ARENA_LEFT);
        expect(f.x).toBeLessThanOrEqual(ARENA_RIGHT);
      }
      expect(Math.abs(m.fighters[0].x - m.fighters[1].x)).toBeGreaterThanOrEqual(100);
    }
  });

  test('unten in side control kann man nicht aufstehen', () => {
    const m = groundMatch('bjj', 'boxing', 0, 'sideControl');
    m.rng.seed = seedWhere(true);
    run(m, 70, IDLE, tap({ grab: true }, { up: true }));
    expect(m.phase).toBe('ground');
  });

  test('spam der abwehr ohne gegneraktion sperrt 30 ticks', () => {
    const m = groundMatch('boxing', 'bjj', 0, 'closedGuard');
    m.rng.seed = seedWhere(true);
    run(m, 1, IDLE, intent({ left: true }, { block: true }));
    expect(m.fighters[1].defendLockout).toBeGreaterThan(0);
    // Pass startet sofort, richtige Abwehr kommt während der Sperre und zählt nicht
    run(m, 70, tap({ grab: true }, { right: true }), (t) => (t === 6 ? intent({ right: true }, { block: true }) : IDLE));
    expect(m.ground!.position).toBe('halfGuard');
  });

  test('ringrichter stellt nach 600 ticks hin', () => {
    const m = groundMatch('bjj', 'boxing', 0, 'closedGuard');
    const ev = run(m, 610);
    expect(ev.some((e) => e.type === 'refStandup')).toBe(true);
    expect(m.phase).toBe('distance');
  });

  test('bodenschlag in mount macht mehr schaden als in guard', () => {
    const guard = groundMatch('boxing', 'bjj', 0, 'closedGuard');
    run(guard, 40, tap({ heavy: true }));
    const mount = groundMatch('boxing', 'bjj', 0, 'mount');
    run(mount, 40, tap({ heavy: true }));
    const lossGuard = 100 - guard.fighters[1].health;
    const lossMount = 100 - mount.fighters[1].health;
    expect(lossGuard).toBeGreaterThan(0);
    expect(lossMount).toBeGreaterThan(lossGuard);
  });

  test('block unten reduziert bodenschläge', () => {
    const open = groundMatch('boxing', 'bjj', 0, 'mount');
    run(open, 40, tap({ heavy: true }));
    const covered = groundMatch('boxing', 'bjj', 0, 'mount');
    run(covered, 40, tap({ heavy: true }), intent({ block: true }));
    expect(100 - covered.fighters[1].health).toBeLessThan(100 - open.fighters[1].health);
  });

  test('ohne gelernte submission passiert bei L am boden nichts', () => {
    const m = groundMatch('boxing', 'bjj', 0, 'mount');
    run(m, 45, tap({ kick: true }));
    expect(m.ground?.pending ?? null).toBeNull();
    expect(m.phase).toBe('ground');
  });

  test('bjj kann aus der guard triangle und armbar, judo keine triangle', () => {
    const bjj = groundMatch('bjj', 'boxing', 1, 'closedGuard');
    expect(availableSub(bjj.fighters[0], 'closedGuard', false, false)).toBe('triangle');
    expect(availableSub(bjj.fighters[0], 'closedGuard', false, true)).toBe('armbarGuard');
    const judo = groundMatch('judo', 'boxing', 1, 'closedGuard');
    expect(availableSub(judo.fighters[0], 'closedGuard', false, false)).toBeNull();
    expect(availableSub(judo.fighters[0], 'closedGuard', false, true)).toBe('armbarGuard');
  });
});

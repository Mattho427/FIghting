import { createMatch } from '../src/sim/match';
import { enterGround } from '../src/sim/ground';
import type { GroundPosition, Match, Side, StyleId } from '../src/sim/types';
import { IDLE, intent, run, seedWhere, tap } from './helpers';

function subMatch(a: StyleId, b: StyleId, top: Side, pos: GroundPosition, attacker: Side): Match {
  const m = createMatch(a, b, 1);
  m.fighters[0].x = 640;
  m.fighters[1].x = 640;
  enterGround(m, top, pos, 1);
  run(m, 25);
  m.rng.seed = seedWhere(true);
  const press = tap({ kick: true });
  run(m, 45, attacker === 0 ? press : IDLE, attacker === 1 ? press : IDLE);
  expect(m.phase).toBe('submission');
  return m;
}

const every = (n: number) => (t: number) => (t % n === 0 ? intent({}, { light: true }) : IDLE);

describe('submissions', () => {
  test('rhythmisches drücken des angreifers erzwingt aufgabe', () => {
    const m = subMatch('bjj', 'boxing', 0, 'mount', 0);
    expect(m.submission?.id).toBe('armbar');
    const ev = run(m, 400, every(10));
    expect(ev.some((e) => e.type === 'tap')).toBe(true);
    expect(m.result?.method).toBe('Submission');
    expect(m.result?.winner).toBe(0);
    expect(m.phase).toBe('over');
  });

  test('verteidiger entkommt und position laut onEscape', () => {
    const m = subMatch('wrestling', 'bjj', 0, 'sideControl', 0);
    expect(m.submission?.id).toBe('kimura');
    const ev = run(m, 400, IDLE, every(10));
    expect(ev.some((e) => e.type === 'subEscape')).toBe(true);
    expect(m.phase).toBe('ground');
    expect(m.ground?.position).toBe('halfGuard');
    expect(m.ground?.top).toBe(0);
  });

  test('armbar aus dem mount verloren: angreifer liegt unten in der guard', () => {
    const m = subMatch('judo', 'bjj', 0, 'mount', 0);
    run(m, 400, IDLE, every(10));
    expect(m.ground?.position).toBe('closedGuard');
    expect(m.ground?.top).toBe(1);
  });

  test('mashing ist schwächer als rhythmus', () => {
    const mash = subMatch('bjj', 'boxing', 0, 'mount', 0);
    run(mash, 72, every(3));
    const rhythm = subMatch('bjj', 'boxing', 0, 'mount', 0);
    run(rhythm, 72, every(9));
    expect(rhythm.submission!.progress).toBeGreaterThan(mash.submission!.progress);
  });

  test('nach 420 ticks entkommt der verteidiger', () => {
    const m = subMatch('bjj', 'boxing', 0, 'mount', 0);
    const ev = run(m, 425);
    expect(ev.some((e) => e.type === 'subEscape')).toBe(true);
    expect(m.phase).toBe('ground');
  });
});

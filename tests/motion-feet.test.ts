import { describe, expect, test } from 'vitest';
import { Animator } from '../src/render/animator';
import { Footwork, legIK } from '../src/render/motion/feet';
import { BONES } from '../src/render/skeleton';
import { createMatch } from '../src/sim/match';
import { STYLES } from '../src/sim/styles';
import type { Match, MoveDef } from '../src/sim/types';

const RAD = Math.PI / 180;

function fk(hip: { x: number; y: number }, thigh: number, shin: number, mirror: 1 | -1) {
  const knee = { x: hip.x + Math.cos(thigh * RAD) * BONES.thigh * mirror, y: hip.y + Math.sin(thigh * RAD) * BONES.thigh };
  const foot = { x: knee.x + Math.cos(shin * RAD) * BONES.shin * mirror, y: knee.y + Math.sin(shin * RAD) * BONES.shin };
  return { knee, foot };
}

describe('bein-ik', () => {
  test('ik: fuß landet am ziel (±0,5 px), knie zeigt nach vorn, beide blickrichtungen', () => {
    for (const mirror of [1, -1] as const) {
      for (const [dx, dy] of [[0, 90], [20, 85], [-25, 80], [10, 70]]) {
        const hip = { x: 500, y: 540 };
        const target = { x: hip.x + dx * mirror, y: hip.y + dy };
        const { thigh, shin } = legIK(hip, target, mirror);
        const { foot } = fk(hip, thigh, shin, mirror);
        expect(Math.hypot(foot.x - target.x, foot.y - target.y)).toBeLessThan(0.5);
        const line = Math.atan2(dy, dx) / RAD;
        expect(thigh).toBeLessThan(line);
        expect(shin).toBeGreaterThan(line);
      }
    }
  });

  test('ik: unerreichbar → gestreckt, keine NaN', () => {
    const hip = { x: 0, y: 0 };
    const { thigh, shin } = legIK(hip, { x: 30, y: 400 }, 1);
    expect(Number.isFinite(thigh) && Number.isFinite(shin)).toBe(true);
    expect(Math.abs(thigh - shin)).toBeLessThan(1);
  });
});

describe('beinarbeit', () => {
  const REST = { n: 22, f: -24 };

  function walk(speed: number, ticks: number) {
    const fw = new Footwork();
    const log: { n: { x: number; y: number }; f: { x: number; y: number } }[] = [];
    let x = 500;
    for (let i = 0; i < ticks; i++) {
      log.push(fw.update(x, 1, REST, true));
      x += speed;
    }
    return log;
  }

  test('beinarbeit: stehender fuß rutscht nicht', () => {
    const log = walk(2, 120);
    for (const k of ['n', 'f'] as const) {
      for (let i = 1; i < log.length; i++) {
        if (log[i][k].y === 0 && log[i - 1][k].y === 0) expect(Math.abs(log[i][k].x - log[i - 1][k].x)).toBeLessThan(0.5);
      }
    }
  });

  test('beinarbeit: schrittzahl passt zum weg', () => {
    const log = walk(2, 120);
    for (const k of ['n', 'f'] as const) {
      let steps = 0;
      let from = log[0][k].x;
      for (let i = 1; i < log.length; i++) {
        if (log[i - 1][k].y === 0 && log[i][k].y < 0) from = log[i - 1][k].x;
        if (log[i - 1][k].y < 0 && log[i][k].y === 0) {
          steps++;
          expect(Math.abs(log[i][k].x - from)).toBeLessThanOrEqual(40);
        }
      }
      expect(steps, k).toBeGreaterThanOrEqual(3);
    }
    for (const t of log) expect(t.n.y < 0 && t.f.y < 0).toBe(false);
  });

  test('beinarbeit: vorwärts vorderer fuß zuerst, rückwärts hinterer zuerst', () => {
    const first = (log: ReturnType<typeof walk>) => log.findIndex((t) => t.n.y < 0) < log.findIndex((t) => t.f.y < 0) || log.findIndex((t) => t.f.y < 0) < 0 ? 'n' : 'f';
    expect(first(walk(2, 60))).toBe('n');
    expect(first(walk(-2, 60))).toBe('f');
  });
});

describe('umdrehen', () => {
  function settle(a: Animator, m: Match, n: number) {
    for (let i = 0; i < n; i++) {
      m.tick++;
      a.update(m);
    }
  }

  test('umdrehen: 8 ticks, |turn| fällt unter 0,2', () => {
    const m = createMatch('boxing', 'boxing', 1);
    const a = new Animator();
    settle(a, m, 20);
    const f = m.fighters[0];
    const old = f.facing;
    f.facing = (-old) as typeof f.facing;
    const turns: number[] = [];
    const mirrors: number[] = [];
    for (let i = 0; i < 10; i++) {
      m.tick++;
      const g = a.update(m).find((x) => x.side === 0)!;
      turns.push(g.turn);
      mirrors.push(g.mirror);
    }
    expect(Math.min(...turns.map(Math.abs))).toBeLessThan(0.2);
    expect(mirrors[0]).toBe(old);
    expect(mirrors[9]).toBe(-old);
    expect(Math.abs(turns[9])).toBe(1);
    // gedreht wird über 8 Ticks, nicht in einem
    expect(turns.filter((t) => Math.abs(t) < 0.99).length).toBeGreaterThanOrEqual(6);
  });

  test('umdrehen mitten im schlag: sofort', () => {
    const m = createMatch('boxing', 'boxing', 1);
    const a = new Animator();
    settle(a, m, 20);
    const f = m.fighters[0];
    const mv = STYLES.boxing.moves.j as MoveDef;
    f.action = { kind: 'strike', move: mv, frame: 1, startup: mv.startup, total: mv.startup + mv.active + mv.recovery, connected: false };
    f.facing = (-f.facing) as typeof f.facing;
    m.tick++;
    const g = a.update(m).find((x) => x.side === 0)!;
    expect(g.mirror).toBe(f.facing);
    expect(Math.abs(g.turn)).toBe(1);
  });
});

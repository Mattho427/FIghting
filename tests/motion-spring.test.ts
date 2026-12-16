import { describe, expect, test } from 'vitest';
import { Animator } from '../src/render/animator';
import { PoseSpring, SPRINGS } from '../src/render/motion/spring';
import { POSES, STANCES, STRIKES } from '../src/render/poses';
import { SEGMENTS, withAngles, type Pose, type SegmentId } from '../src/render/skeleton';
import { createMatch } from '../src/sim/match';
import { FIGHT_STYLES, STYLES } from '../src/sim/styles';
import type { Match, MoveDef } from '../src/sim/types';

const LIMBS: SegmentId[] = ['uArmN', 'fArmN', 'uArmF', 'fArmF', 'thighN', 'shinN', 'thighF', 'shinF'];
const diff = (a: number, b: number) => Math.abs((((b - a) % 360) + 540) % 360 - 180);

function limbOf(base: Pose, hit: Pose): SegmentId {
  let best: SegmentId = 'uArmN';
  for (const k of LIMBS) if (diff(base.a[k], hit.a[k]) > diff(base.a[best], hit.a[best])) best = k;
  return best;
}

function idle(a: Animator, m: Match, n: number) {
  for (let i = 0; i < n; i++) {
    m.tick++;
    a.update(m);
  }
}

describe('federn', () => {
  test('feder: kommt ohne endloses schwingen an', () => {
    for (const [name, sp] of Object.entries(SPRINGS)) {
      const s = new PoseSpring(POSES.block);
      const target = withAngles(POSES.block, { uArmN: POSES.block.a.uArmN + 60 });
      for (let i = 0; i < 120; i++) s.step(target, { ...sp, bind: undefined });
      expect(diff(s.pose.a.uArmN, target.a.uArmN), name).toBeLessThan(0.5);
      s.step(target, { ...sp, bind: undefined });
      expect(diff(s.pose.a.uArmN, target.a.uArmN), name).toBeLessThan(0.5);
    }
  });

  test('feder: strike schwingt leicht über', () => {
    const s = new PoseSpring(POSES.block);
    const start = POSES.block.a.uArmN;
    const target = withAngles(POSES.block, { uArmN: start + 60 });
    let max = 0;
    for (let i = 0; i < 40; i++) {
      s.step(target, { ...SPRINGS.strike, bind: undefined });
      max = Math.max(max, s.pose.a.uArmN - start);
    }
    expect(max - 60).toBeGreaterThanOrEqual(1);
    expect(max - 60).toBeLessThanOrEqual(8);
  });

  test('feder: bind begrenzt den abstand', () => {
    const s = new PoseSpring(POSES.block);
    const target = withAngles(POSES.block, { uArmN: POSES.block.a.uArmN + 90, thighF: POSES.block.a.thighF - 50 });
    s.step(target, { k: 0.01, d: 0.5, bind: 6 });
    for (const k of SEGMENTS) expect(diff(s.pose.a[k], target.a[k])).toBeLessThanOrEqual(6 + 1e-9);
  });

  test('animator: aktive schlagbilder ≤ 6° an der trefferhaltung', () => {
    for (const id of FIGHT_STYLES) {
      const style = STYLES[id]!;
      for (const mv of Object.values(style.moves) as MoveDef[]) {
        if (!mv) continue;
        const m = createMatch(id, 'boxing', 1);
        const a = new Animator();
        idle(a, m, 30);
        const f = m.fighters[0];
        const base = STANCES[style.stance];
        const hit = STRIKES[mv.anim].hit(base);
        const limb = limbOf(base, hit);
        const total = mv.startup + mv.active + mv.recovery;
        for (let fr = 0; fr < total; fr++) {
          f.action = { kind: 'strike', move: mv, frame: fr, startup: mv.startup, total, connected: false };
          m.tick++;
          const out = a.update(m).find((g) => g.side === 0)!;
          if (fr >= mv.startup && fr < mv.startup + mv.active) {
            expect(diff(out.pose.a[limb], hit.a[limb]), `${id}:${mv.anim}:${limb}@${fr}`).toBeLessThanOrEqual(6);
          }
        }
      }
    }
  });

  test('animator: block nach 3 ticks ≤ 10°', () => {
    const m = createMatch('boxing', 'boxing', 1);
    const a = new Animator();
    idle(a, m, 30);
    const f = m.fighters[0];
    f.action = { kind: 'block' };
    let out = a.update(m);
    for (let i = 1; i < 3; i++) {
      m.tick++;
      f.actionTicks = i;
      out = a.update(m);
    }
    const p = out.find((g) => g.side === 0)!.pose;
    // Oberkörper: die Beine stehen auf festen Fußpunkten (Bein-IK)
    for (const k of ['torso', 'head', 'uArmN', 'fArmN', 'uArmF', 'fArmF'] as const) expect(diff(p.a[k], POSES.block.a[k]), k).toBeLessThanOrEqual(10);
  });

  test('animator: sprung auf startposition (> 120 px) gleitet nicht', () => {
    const m = createMatch('boxing', 'boxing', 1);
    const a = new Animator();
    idle(a, m, 20);
    m.fighters[0].x += 300;
    m.tick++;
    const out = a.update(m).find((g) => g.side === 0)!;
    expect(out.ax).toBe(m.fighters[0].x);
  });
});

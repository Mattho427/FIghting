import { describe, expect, test } from 'vitest';
import { Animator } from '../src/render/animator';
import { Ragdoll } from '../src/render/motion/ragdoll';
import { fallPose } from '../src/render/motion/reaction';
import { POSES, STANCES } from '../src/render/poses';
import { BONES, SEGMENTS, lerpAngle, solvePose, type Pose } from '../src/render/skeleton';
import { enterGround } from '../src/sim/ground';
import { createMatch, stepMatch } from '../src/sim/match';
import { IDLE } from './helpers';

const stance = STANCES.boxing;
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const diff = (a: number, b: number) => Math.abs(lerpAngle(a, b, 1) - a);

function run(r: Ragdoll, n: number): Pose[] {
  const out: Pose[] = [];
  for (let i = 0; i < n; i++) {
    r.step();
    out.push(r.pose());
  }
  return out;
}

describe('ragdoll', () => {
  test('knochen behalten ihre länge, nichts geht unter den boden', () => {
    const r = new Ragdoll(stance, { cls: 'straight', strength: 7 });
    for (const p of run(r, 150)) {
      const j = solvePose(p, 0, 0, 1);
      for (const v of Object.values(j)) if (typeof v === 'object') expect(v.y).toBeLessThanOrEqual(1.5);
      for (const v of Object.values(p.a)) expect(Number.isFinite(v)).toBe(true);
    }
    const pts = r.points();
    expect(dist(pts.pelvis, pts.neck)).toBeCloseTo(BONES.torso, 0);
    expect(dist(pts.kneeN, pts.footN)).toBeCloseTo(BONES.shin, 0);
  });

  test('kommt liegend zur ruhe', () => {
    const r = new Ragdoll(stance, { cls: 'straight', strength: 6 });
    run(r, 160);
    expect(r.resting).toBe(true);
    const j = solvePose(r.pose(), 0, 0, 1);
    expect(j.pelvis.y).toBeGreaterThan(-30);
    expect(j.head.y).toBeGreaterThan(-35);
  });

  test('gerade von vorn: kippt nach hinten; lowkick fällt anders', () => {
    const a = new Ragdoll(stance, { cls: 'straight', strength: 8 });
    run(a, 160);
    const ja = solvePose(a.pose(), 0, 0, 1);
    expect(ja.head.x).toBeLessThan(ja.pelvis.x);
    const b = new Ragdoll(stance, { cls: 'low', strength: 8 });
    run(b, 160);
    const jb = solvePose(b.pose(), 0, 0, 1);
    expect(Math.abs(jb.head.x - ja.head.x) + Math.abs(jb.footN.x - ja.footN.x)).toBeGreaterThan(15);
  });

  test('ohne zufall: gleicher sturz, gleiches bild', () => {
    const a = run(new Ragdoll(stance, { cls: 'hook', strength: 5 }), 80);
    const b = run(new Ragdoll(stance, { cls: 'hook', strength: 5 }), 80);
    expect(a).toEqual(b);
  });

  test('kein glied dreht sich schneller als 28° je tick', () => {
    for (const cls of ['straight', 'hook', 'body', 'low'] as const) {
      const r = new Ragdoll(stance, { cls, strength: 9 });
      let prev = r.pose();
      for (const p of run(r, 120)) {
        for (const k of SEGMENTS) expect(diff(prev.a[k], p.a[k]), `${cls} ${k}`).toBeLessThanOrEqual(28.001);
        prev = p;
      }
    }
  });
});

describe('ragdoll im animator', () => {
  function knockdown(): { m: ReturnType<typeof createMatch>; a: Animator } {
    const m = createMatch('boxing', 'boxing', 3);
    const a = new Animator();
    for (let i = 0; i < 5; i++) {
      stepMatch(m, [IDLE, IDLE]);
      a.update(m);
    }
    m.fighters[1].daze = 200;
    return { m, a };
  }

  test('niederschlag: der sturz kommt aus der ragdoll, danach steht er wieder auf', () => {
    const { m, a } = knockdown();
    let used = false;
    let low = -999;
    for (let t = 0; t < 400; t++) {
      stepMatch(m, [IDLE, IDLE]);
      const figs = a.update(m);
      const f = figs.find((g) => g.side === 1)!;
      if (m.phase === 'knockdown' && m.knockdown!.ticks > 4 && m.knockdown!.ticks < 60) {
        const fp = fallPose(m.knockdown!.ticks, stance);
        if (SEGMENTS.some((k) => diff(fp.a[k], f.pose.a[k]) > 10)) used = true;
        low = Math.max(low, solvePose(f.pose, 0, 0, 1).pelvis.y);
      }
    }
    expect(m.phase).toBe('distance');
    expect(used).toBe(true);
    expect(low).toBeGreaterThan(-30);
  });

  test('k.o. im stand: bleibt liegen', () => {
    const m = createMatch('boxing', 'boxing', 3);
    const a = new Animator();
    stepMatch(m, [IDLE, IDLE]);
    a.update(m);
    m.fighters[1].health = 0;
    let f = a.update(m)[0];
    for (let t = 0; t < 200; t++) {
      stepMatch(m, [IDLE, IDLE]);
      f = a.update(m).find((g) => g.side === 1)!;
    }
    expect(m.result?.method).toBe('KO');
    expect(solvePose(f.pose, 0, 0, 1).pelvis.y).toBeGreaterThan(-30);
    expect(solvePose(f.pose, 0, 0, 1).head.y).toBeGreaterThan(-35);
  });

  test('liegt er schon, kommt er sofort zur ruhe', () => {
    const r = new Ragdoll(POSES.down, null);
    run(r, 60);
    expect(r.resting).toBe(true);
  });
});

describe('ragdoll nach nachsetzen', () => {
  test('nach dem boden beginnt der nächste sturz frisch im stehen, nicht aus der alten liegehaltung', () => {
    const m = createMatch('boxing', 'boxing', 3);
    const a = new Animator();
    for (let i = 0; i < 5; i++) {
      stepMatch(m, [IDLE, IDLE]);
      a.update(m);
    }
    m.fighters[1].daze = 200;
    for (let t = 0; t < 70; t++) {
      stepMatch(m, [IDLE, IDLE]);
      a.update(m);
    }
    expect(m.phase).toBe('knockdown');
    // nachsetzen: es geht auf den Boden, später stehen beide wieder
    enterGround(m, 0, 'sideControl', 1);
    m.knockdown = null;
    for (let t = 0; t < 30; t++) a.update(m);
    m.phase = 'distance';
    m.ground = null;
    for (const f of m.fighters) {
      f.action = { kind: 'idle' };
      f.daze = 0;
    }
    for (let t = 0; t < 60; t++) {
      stepMatch(m, [IDLE, IDLE]);
      a.update(m);
    }
    m.fighters[1].daze = 200;
    let first: number | null = null;
    for (let t = 0; t < 10 && first === null; t++) {
      stepMatch(m, [IDLE, IDLE]);
      const f = a.update(m).find((g) => g.side === 1)!;
      if ((m.phase as string) === 'knockdown') first = solvePose(f.pose, 0, 0, 1).pelvis.y;
    }
    expect(first).not.toBeNull();
    expect(first!).toBeLessThan(-60);
  });
});

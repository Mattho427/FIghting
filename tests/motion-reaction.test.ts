import { describe, expect, test } from 'vitest';
import { Animator } from '../src/render/animator';
import { fallPose, hitClass, reactionImpulses } from '../src/render/motion/reaction';
import { POSES } from '../src/render/poses';
import { createMatch } from '../src/sim/match';
import { STYLES } from '../src/sim/styles';
import type { Match, MoveDef } from '../src/sim/types';

const move = (style: keyof typeof STYLES, anim: string): MoveDef => {
  for (const mv of Object.values(STYLES[style]!.moves) as MoveDef[]) if (mv && mv.anim === anim) return mv;
  throw new Error(`${style}:${anim}`);
};

describe('treffer-reaktion', () => {
  test('klassen: jab hoch → straight, hook hoch → hook, bodyHook → body, lowKick → low', () => {
    expect(hitClass(move('boxing', 'jab'))).toBe('straight');
    expect(hitClass(move('boxing', 'hook'))).toBe('hook');
    expect(hitClass(move('boxing', 'bodyHook'))).toBe('body');
    expect(hitClass(move('kickboxing', 'lowKick'))).toBe('low');
  });

  /** Kopf/Rumpf/Schienbein des Getroffenen nach `after` Ticks, mit und ohne Treffer-Ereignis. */
  function react(mv: MoveDef, strength: number, hits = 1, after = 3) {
    const run = (withHit: boolean) => {
      const m: Match = createMatch('boxing', 'boxing', 1);
      const a = new Animator();
      for (let i = 0; i < 20; i++) {
        m.tick++;
        a.update(m);
      }
      const total = mv.startup + mv.active + mv.recovery;
      m.fighters[0].action = { kind: 'strike', move: mv, frame: mv.startup, startup: mv.startup, total, connected: true };
      m.fighters[1].action = { kind: 'hitstun', frames: 20, heavy: false };
      const heads: number[] = [];
      let last = a.update(m);
      for (let i = 0; i < Math.max(hits, after); i++) {
        m.events = withHit && i < hits ? [{ type: 'hit', side: 0, strength }] : [];
        m.tick++;
        m.fighters[1].actionTicks = i;
        last = a.update(m);
        heads.push(last.find((g) => g.side === 1)!.pose.a.head);
      }
      return { pose: last.find((g) => g.side === 1)!.pose, heads };
    };
    return { hit: run(true), calm: run(false) };
  }

  test('reaktion: richtung je klasse', () => {
    const s = react(move('boxing', 'jab'), 4);
    expect(s.hit.pose.a.head - s.calm.pose.a.head).toBeLessThanOrEqual(-10);
    const h = react(move('boxing', 'hook'), 4);
    expect(h.hit.pose.a.head - h.calm.pose.a.head).toBeGreaterThanOrEqual(8);
    const b = react(move('boxing', 'bodyHook'), 4);
    expect(b.hit.pose.a.torso - b.calm.pose.a.torso).toBeGreaterThanOrEqual(12);
    const l = react(move('kickboxing', 'lowKick'), 4);
    expect(l.hit.pose.a.shinN - l.calm.pose.a.shinN).toBeGreaterThanOrEqual(10);
  });

  test('reaktion: stärker = mehr ausschlag', () => {
    const weak = reactionImpulses('straight', 2);
    const hard = reactionImpulses('straight', 6);
    expect(Math.abs(hard.head!)).toBeGreaterThan(Math.abs(weak.head!));
    const a = react(move('boxing', 'jab'), 2);
    const b = react(move('boxing', 'jab'), 6);
    expect(b.hit.pose.a.head - b.calm.pose.a.head).toBeLessThan(a.hit.pose.a.head - a.calm.pose.a.head);
  });

  test('trefferserie: 10 treffer in 10 ticks → kopf höchstens 60° von der grundhaltung', () => {
    const r = react(move('boxing', 'jab'), 8, 10, 10);
    for (let i = 0; i < r.hit.heads.length; i++) expect(Math.abs(r.hit.heads[i] - r.calm.heads[i])).toBeLessThanOrEqual(60);
  });

  test('niederschlag: fall beschleunigt, kurzer federer, endet in down', () => {
    const ys = Array.from({ length: 70 }, (_, t) => fallPose(t, POSES.block).y);
    // Fallphase: Schritte werden größer
    const steps = ys.slice(9, 26).map((y, i) => y - ys[8 + i]);
    expect(steps[steps.length - 1]).toBeGreaterThan(steps[0]);
    expect(steps.every((d) => d >= -1e-9)).toBe(true);
    // Federer nach dem Aufprall: kurz wieder etwas hoch
    expect(Math.min(...ys.slice(27, 36))).toBeLessThan(POSES.down.y - 1);
    expect(fallPose(69, POSES.block)).toEqual(POSES.down);
  });
});

import { Animator } from '../src/render/animator';
import { POSES, STRIKES } from '../src/render/poses';
import { SEGMENTS } from '../src/render/skeleton';
import { AiController } from '../src/ai/ai';
import { createMatch, stepMatch } from '../src/sim/match';
import { enterGround, POSITIONS } from '../src/sim/ground';
import { startSubmission, SUBMISSIONS } from '../src/sim/submission';
import { FIGHT_STYLES, STYLES, STYLE_ORDER } from '../src/sim/styles';
import type { GroundPosition, SubmissionId } from '../src/sim/types';
import type { RenderFigure } from '../src/render/animator';

function sane(figs: RenderFigure[]) {
  const sides = new Set(figs.map((f) => f.side));
  expect(sides.has(0) && sides.has(1)).toBe(true);
  for (const f of figs) {
    expect(Number.isFinite(f.ax) && Number.isFinite(f.ay)).toBe(true);
    expect(Number.isFinite(f.pose.x) && Number.isFinite(f.pose.y)).toBe(true);
    for (const k of SEGMENTS) expect(Number.isFinite(f.pose.a[k])).toBe(true);
  }
}

describe('animator', () => {
  test('jede move.anim und takedown-anim aller stile hat eine pose', () => {
    for (const id of FIGHT_STYLES) {
      const s = STYLES[id]!;
      for (const mv of Object.values(s.moves)) if (mv) expect(STRIKES[mv.anim], `${id}:${mv.anim}`).toBeDefined();
      for (const td of [s.grappling.shoot, s.grappling.clinchTakedown]) expect(POSES[td.anim], `${id}:${td.anim}`).toBeDefined();
      expect(POSES[s.stance], id).toBeDefined();
    }
  });

  test('jede bodenposition und submission liefert beide figuren', () => {
    for (const pos of Object.keys(POSITIONS) as GroundPosition[]) {
      const m = createMatch('bjj', 'boxing', 1);
      enterGround(m, 0, pos, 1);
      const a = new Animator();
      for (let i = 0; i < 20; i++) sane(a.update(m));
    }
    for (const sub of Object.keys(SUBMISSIONS) as SubmissionId[]) {
      const m = createMatch('bjj', 'boxing', 1);
      enterGround(m, 0, 'mount', 1);
      startSubmission(m, 0, sub);
      const a = new Animator();
      for (let i = 0; i < 20; i++) sane(a.update(m));
    }
  });

  test('animator liefert in jeder phase beide figuren', () => {
    const phases = new Set<string>();
    for (const seed of [1, 2, 3]) {
      const m = createMatch(STYLE_ORDER[seed % STYLE_ORDER.length], 'bjj', seed);
      const ai0 = new AiController(seed);
      const ai1 = new AiController(seed + 50);
      const anim = new Animator();
      for (let t = 0; t < 30000 && !m.result; t++) {
        stepMatch(m, [ai0.decide(m, 0), ai1.decide(m, 1)]);
        const figs = anim.update(m);
        if (t % 30 === 0) {
          sane(figs);
          phases.add(m.phase);
        }
      }
      for (let t = 0; t < 30; t++) sane(anim.update(m));
    }
    expect(phases.has('distance')).toBe(true);
    expect(phases.has('ground')).toBe(true);
  });
});

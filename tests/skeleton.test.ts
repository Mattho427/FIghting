import { BONES, lerpPose, solvePose, type Pose } from '../src/render/skeleton';
import { PAIRS, POSES } from '../src/render/poses';
import { createMatch } from '../src/sim/match';
import { STYLES } from '../src/sim/styles';
import { POSITIONS } from '../src/sim/ground';
import { SUBMISSIONS } from '../src/sim/submission';

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

const sample: Pose = {
  x: 4, y: -90,
  a: { torso: -80, head: -75, uArmN: 40, fArmN: -60, uArmF: 70, fArmF: -80, thighN: 75, shinN: 100, thighF: 115, shinF: 85 },
};

describe('skelett', () => {
  test('gelenke haben knochenlängen', () => {
    const j = solvePose(sample, 300, 600, 1);
    expect(dist(j.pelvis, j.neck)).toBeCloseTo(BONES.torso, 5);
    expect(dist(j.elbowN, j.handN)).toBeCloseTo(BONES.fArm, 5);
    expect(dist(j.kneeF, j.footF)).toBeCloseTo(BONES.shin, 5);
    expect(dist(j.pelvis, j.kneeN)).toBeCloseTo(BONES.thigh, 5);
  });

  test('lerpPose nimmt kürzesten winkelweg (350° → 10°)', () => {
    const a = { ...sample, a: { ...sample.a, torso: 350 } };
    const b = { ...sample, a: { ...sample.a, torso: 10 } };
    const mid = lerpPose(a, b, 0.5);
    expect(Math.cos((mid.a.torso * Math.PI) / 180)).toBeCloseTo(1, 5);
  });

  test('spiegeln kehrt x um den anker um', () => {
    const r = solvePose(sample, 100, 0, 1);
    const l = solvePose(sample, 100, 0, -1);
    expect(l.handN.x).toBeCloseTo(200 - r.handN.x, 5);
    expect(l.handN.y).toBeCloseTo(r.handN.y, 5);
  });

  test('alle stances der stile existieren', () => {
    for (const s of Object.values(STYLES)) expect(POSES[s!.stance], s!.id).toBeDefined();
  });

  test('alle paare haben top und bottom', () => {
    const needed = ['clinch', ...Object.keys(POSITIONS), ...Object.keys(SUBMISSIONS)];
    for (const k of needed) {
      expect(PAIRS[k], k).toBeDefined();
      expect(PAIRS[k].top).toBeDefined();
      expect(PAIRS[k].bottom).toBeDefined();
    }
  });

  test('stehende posen stehen auf dem boden', () => {
    for (const k of ['boxing', 'bjj', 'block', 'duck']) {
      const j = solvePose(POSES[k], 0, 0, 1);
      expect(Math.max(j.footN.y, j.footF.y), k).toBeCloseTo(0, 0);
    }
  });

  test('gleicher stil gegeneinander: zweite figur nutzt altColors', () => {
    const m = createMatch('bjj', 'bjj', 1);
    expect(m.fighters[1].colors.topColor).toBe(STYLES.bjj.altColors.topColor);
    expect(m.fighters[0].colors.topColor).toBe(STYLES.bjj.outfit.topColor);
  });
});

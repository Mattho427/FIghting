import { opponentStyle } from '../src/career/opponent';
import { ROSTER } from '../src/career/roster';
import { bodyWidths, drawFigure } from '../src/render/figure';
import { POSES } from '../src/render/poses';
import { solvePose } from '../src/render/skeleton';
import { drawTownFigure, townLook } from '../src/render/townFigure';
import { buildStyle, createProfile, defaultAppearance } from '../src/progress/profile';
import { createMatch, createMatchFromDefs } from '../src/sim/match';
import { powerMult, spendStamina } from '../src/sim/fighter';
import { STYLES } from '../src/sim/styles';
import { playerLook } from '../src/ui/widgets';
import { fakeCtx } from './fakecanvas';

const fresh = () => createProfile('Kim', 'boxing', defaultAppearance('boxing'), 'k1');

describe('muskeln', () => {
  test('buildStyle trägt muskeln in stildaten und outfit', () => {
    const p = fresh();
    p.fitness.muscle = 40;
    const s = buildStyle(p);
    expect(s.muscle).toBe(40);
    expect(s.outfit.muscle).toBe(40);
    expect(playerLook(p).outfit.muscle).toBe(40);
  });

  test('muskeln: schlagwirkung bis +10 %, ausdauer bis +20 %', () => {
    const m = createMatchFromDefs({ ...STYLES.boxing, muscle: 100 }, { ...STYLES.boxing, muscle: 0 }, 1);
    const [big, small] = m.fighters;
    expect(powerMult(big) / powerMult(small)).toBeCloseTo(1.1, 5);
    spendStamina(big, 10);
    spendStamina(small, 10);
    expect((100 - big.stamina) / (100 - small.stamina)).toBeCloseTo(1.2, 5);
  });

  test('bodyWidths: oberarm und oberschenkel +35 % bei 100, unterarm +20 %', () => {
    const base = bodyWidths();
    expect(base.uArm).toBe(13);
    expect(base.torso).toBe(1);
    const big = bodyWidths(100);
    expect(big.uArm).toBeCloseTo(13 * 1.35, 5);
    expect(big.thigh).toBeCloseTo(19 * 1.35, 5);
    expect(big.fArm).toBeCloseTo(11.5 * 1.2, 5);
    expect(big.torso).toBeCloseTo(1.35, 5);
  });

  test('figur mit muskeln zeichnet anders als ohne', () => {
    const j = solvePose(POSES[Object.keys(POSES)[0] as keyof typeof POSES], 300, 600, 1);
    const sum = (muscle: number) => {
      const f = fakeCtx();
      const o = STYLES.boxing.outfit;
      drawFigure(f.ctx, j, { outfit: { ...o, muscle }, colors: { topColor: o.topColor, bottomColor: o.bottomColor, accent: o.accent } });
      return f.sum();
    };
    expect(sum(100)).not.toBe(sum(0));
  });

  test('stadtfigur: townLook trägt muskeln, zeichnet breiter', () => {
    const a = defaultAppearance('boxing');
    expect(townLook(a, [], 70).muscle).toBe(70);
    expect(townLook(a).muscle).toBe(0);
    const sum = (muscle: number) => {
      const f = fakeCtx();
      drawTownFigure(f.ctx, townLook(a, [], muscle), 100, 100, 'down', 0, 0);
      return f.sum();
    };
    expect(sum(100)).not.toBe(sum(0));
  });

  test('gegner haben keine muskeln', () => {
    const s = opponentStyle(ROSTER[0], 0);
    expect(s.muscle ?? 0).toBe(0);
    expect(createMatch('boxing', 'judo', 1).fighters[0].style.muscle ?? 0).toBe(0);
  });
});

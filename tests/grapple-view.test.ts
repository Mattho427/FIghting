import { Animator, type RenderFigure } from '../src/render/animator';
import { controlHints, drawHud, newHudState } from '../src/render/hud';
import { solvePose } from '../src/render/skeleton';
import { enterGround } from '../src/sim/ground';
import { enterClinch } from '../src/sim/grapple';
import { createMatch } from '../src/sim/match';
import type { Match, Side } from '../src/sim/types';
import { fakeCtx } from './fakecanvas';

function clinch(control: number): Match {
  const m = createMatch('muaythai', 'boxing', 1);
  enterClinch(m);
  m.clinch!.control = control;
  return m;
}

function hudTexts(m: Match, player: Side = 0): string[] {
  const f = fakeCtx();
  drawHud(f.ctx, m, newHudState(['A', 'B']), player);
  return f.texts;
}

/** Lässt den Animator einschwingen und gibt die letzten Figuren zurück. */
function settle(m: Match, ticks = 60): RenderFigure[] {
  const a = new Animator();
  let figs: RenderFigure[] = [];
  for (let i = 0; i < ticks; i++) figs = a.update(m);
  return figs;
}

const fig = (figs: RenderFigure[], side: Side) => figs.find((f) => f.side === side && (f.part === 'all' || f.part === 'back'))!;
const joints = (f: RenderFigure) => solvePose(f.pose, f.ax, f.ay, f.mirror);
/** Höhe der höheren Hand (kleineres y = höher). */
const handY = (f: RenderFigure) => {
  const j = joints(f);
  return Math.min(j.handN.y, j.handF.y);
};

describe('clinch und boden im bild', () => {
  test('anzeige: clinch-balken zeigt innen: du ab 50', () => {
    expect(hudTexts(clinch(60))).toContain('INNEN: DU');
    expect(hudTexts(clinch(-60))).toContain('INNEN: GEGNER');
    expect(hudTexts(clinch(-60), 1)).toContain('INNEN: DU');
    const low = hudTexts(clinch(40));
    expect(low.some((t) => t.startsWith('INNEN'))).toBe(false);
  });

  test('anzeige: druck-balken am boden', () => {
    const m = createMatch('bjj', 'boxing', 1);
    enterGround(m, 0, 'mount', 1);
    const t = hudTexts(m);
    expect(t).toContain('RAUM');
    expect(t).toContain('DRUCK');
    // kein Druck-Balken im Stand
    expect(hudTexts(createMatch('bjj', 'boxing', 1))).not.toContain('DRUCK');
  });

  test('hinweise: clinch nennt innenposition mit der taste zum gegner', () => {
    const m = clinch(0);
    const hints = controlHints(m, 0);
    expect(hints.length).toBeLessThanOrEqual(4);
    expect(hints.find((h) => h.label === 'Innenposition')?.keys).toEqual([m.fighters[0].facing === 1 ? 'D' : 'A']);
    expect(hints.some((h) => h.keys.includes('LEER'))).toBe(false);
    m.fighters[0].facing = (-m.fighters[0].facing) as 1 | -1;
    expect(controlHints(m, 0).find((h) => h.label === 'Innenposition')?.keys).toEqual([m.fighters[0].facing === 1 ? 'D' : 'A']);
  });

  test('hinweise: boden nennt druck bzw. hüfte raus', () => {
    const top = createMatch('bjj', 'boxing', 1);
    enterGround(top, 0, 'mount', 1);
    const th = controlHints(top, 0);
    expect(th[1]).toEqual({ keys: ['A', 'D'], label: 'halten: Druck' });
    expect(th.length).toBeLessThanOrEqual(4);
    const bottom = createMatch('bjj', 'boxing', 1);
    enterGround(bottom, 1, 'closedGuard', 1);
    const bh = controlHints(bottom, 0);
    expect(bh[1]).toEqual({ keys: ['A', 'D'], label: 'halten: Hüfte raus' });
    expect(bh.length).toBeLessThanOrEqual(4);
  });

  test('figuren: innen hat die arme höher als außen', () => {
    const inside = settle(clinch(80));
    expect(handY(fig(inside, 0))).toBeLessThan(handY(fig(inside, 1)) - 4);
    const outside = settle(clinch(-80));
    expect(handY(fig(outside, 1))).toBeLessThan(handY(fig(outside, 0)) - 4);
  });

  test('figuren: pummeln lässt einen arm nach innen-oben schwimmen', () => {
    const m = clinch(0);
    const a = new Animator();
    let figs: RenderFigure[] = [];
    for (let i = 0; i < 60; i++) figs = a.update(m);
    const before = handY(fig(figs, 0));
    m.clinch!.pummelAt[0] = m.tick;
    for (let i = 0; i < 5; i++) figs = a.update(m);
    expect(handY(fig(figs, 0))).toBeLessThan(before - 4);
  });

  test('figuren: druck senkt die hüfte des oberen', () => {
    const at = (w: number) => {
      const m = createMatch('bjj', 'boxing', 1);
      enterGround(m, 0, 'mount', 1);
      m.ground!.weight = w;
      return joints(fig(settle(m), 0)).pelvis.y;
    };
    expect(at(80)).toBeGreaterThan(at(0) + 4);
  });

  test('figuren: raum schiebt die hüfte des unteren weg', () => {
    const at = (w: number) => {
      const m = createMatch('bjj', 'boxing', 1);
      enterGround(m, 0, 'closedGuard', 1);
      m.ground!.weight = w;
      return joints(fig(settle(m), 1)).pelvis.x;
    };
    expect(Math.abs(at(-80) - at(0))).toBeGreaterThan(5);
  });
});

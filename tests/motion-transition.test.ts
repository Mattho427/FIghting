import { describe, expect, test } from 'vitest';
import { AiController } from '../src/ai/ai';
import { Animator, type RenderFigure } from '../src/render/animator';
import { Transition, tuck } from '../src/render/motion/transition';
import { PAIRS, STANCES } from '../src/render/poses';
import { SEGMENTS, solvePose, type Pose } from '../src/render/skeleton';
import { createMatch, stepMatch } from '../src/sim/match';
import { STYLE_ORDER } from '../src/sim/styles';

const diff = (a: number, b: number) => Math.abs((((b - a) % 360) + 540) % 360 - 180);

function spread(p: Pose): number {
  const j = solvePose(p, 0, 0, 1);
  const d = (v: { x: number; y: number }) => Math.hypot(v.x - j.pelvis.x, v.y - j.pelvis.y);
  return (d(j.handN) + d(j.handF) + d(j.footN) + d(j.footF)) / 4;
}

describe('übergänge', () => {
  test('tuck: k = 0 ändert nichts, k = 1 zieht glieder ein', () => {
    const p = STANCES.boxing;
    expect(tuck(p, 0)).toEqual(p);
    expect(spread(tuck(p, 1))).toBeLessThan(spread(p));
  });

  test('übergang: mitte ist eingezogen', () => {
    const from = STANCES.boxing;
    const to = PAIRS.mount.bottom;
    const tr = new Transition();
    tr.start(from, to, 16);
    const poses: Pose[] = [];
    for (let i = 0; i <= 16; i++) {
      poses.push(tr.at()!);
      tr.step();
    }
    expect(tr.at()).toBeNull();
    const mid = spread(poses[8]);
    const plain = (spread(from) + spread(to)) / 2;
    expect(mid).toBeLessThan(plain);
  });

  test('übergang im stand (clinch): beine bleiben, nur arme ziehen ein', () => {
    const from = STANCES.muaythai;
    const to = STANCES.boxing;
    const tr = new Transition();
    tr.start(from, to, 16, 0, false);
    for (let i = 0; i < 8; i++) tr.step();
    const mid = tr.at()!;
    for (const [th, sh] of [['thighN', 'shinN'], ['thighF', 'shinF']] as const) {
      const bend = diff(mid.a[th], mid.a[sh]);
      const ends = Math.max(diff(from.a[th], from.a[sh]), diff(to.a[th], to.a[sh]));
      expect(bend).toBeLessThanOrEqual(ends + 1);
    }
    const armEnds = Math.min(diff(from.a.uArmN, from.a.fArmN), diff(to.a.uArmN, to.a.fArmN));
    expect(diff(mid.a.uArmN, mid.a.fArmN)).toBeGreaterThanOrEqual(armEnds - 1);
  });

  test('übergang: wurf hebt das becken auf einem bogen', () => {
    const from = STANCES.judo;
    const to = PAIRS.sideControl.bottom;
    const tr = new Transition();
    tr.start(from, to, 20, 14);
    const ys: number[] = [];
    for (let i = 0; i <= 20; i++) {
      ys.push(tr.at()!.y);
      tr.step();
    }
    const straight = (i: number) => from.y + (to.y - from.y) * i / 20;
    expect(ys[10]).toBeLessThan(straight(10) - 8);
  });

  test('keine wilden drehungen', () => {
    for (const seed of [1, 2, 3]) {
      const m = createMatch(STYLE_ORDER[seed % STYLE_ORDER.length], 'bjj', seed);
      const ai0 = new AiController(seed);
      const ai1 = new AiController(seed + 50);
      const anim = new Animator();
      let prev: RenderFigure[] | null = null;
      for (let t = 0; t < 30000 && !m.result; t++) {
        stepMatch(m, [ai0.decide(m, 0), ai1.decide(m, 1)]);
        const figs = anim.update(m);
        if (prev) {
          for (const f of figs) {
            const p = prev.find((q) => q.side === f.side && q.part === f.part);
            const fighter = m.fighters[f.side];
            // Schläge sind absichtlich explosiv, ein Treffer ist ein Stoß; beim Spiegeln springt das Bild ohnehin
            // auch ein K.o. oder Niederschlag durch einen geblockten Schlag (Restschaden) ist ein Stoß
            const struck = m.events.some((e) => (e.type === 'hit' || e.type === 'counter' || e.type === 'ko' || e.type === 'tko' || e.type === 'knockdown') && e.side === 1 - f.side);
            if (!p || p.mirror !== f.mirror || fighter.action.kind === 'strike' || struck) continue;
            for (const k of SEGMENTS) {
              expect(diff(p.pose.a[k], f.pose.a[k]), `seed ${seed} t ${t} ${m.phase} ${fighter.action.kind} ${k}`).toBeLessThanOrEqual(30);
            }
          }
        }
        prev = figs;
      }
    }
    // drei ganze Kämpfe Bild für Bild: die Dauer hängt vom Kampfverlauf ab
  }, 20000);
});

import { Animator, stanceFor, type RenderFigure } from '../src/render/animator';
import { fightLook } from '../src/render/figure';
import { controlHints } from '../src/render/hud';
import { ARENA_LEFT } from '../src/sim/constants';
import { createMatch } from '../src/sim/match';
import type { Match } from '../src/sim/types';

const fig = (figs: RenderFigure[], side: 0 | 1) => figs.find((f) => f.side === side)!;

/** Lässt Spieler 0 `ticks` lang gehen und liefert die Spanne der Beckenhöhe nach dem Einschwingen. */
function walkSpan(leg: number): number {
  const m = createMatch('boxing', 'boxing', 1);
  const f = m.fighters[0];
  f.leg = leg;
  f.action = { kind: 'walk', dir: f.facing };
  const anim = new Animator();
  const ys: number[] = [];
  for (let t = 0; t < 90; t++) {
    m.tick++;
    const p = fig(anim.update(m), 0);
    if (t >= 30) ys.push(p.pose.y);
  }
  return Math.max(...ys) - Math.min(...ys);
}

function settledTorso(body: number): number {
  const m = createMatch('boxing', 'boxing', 1);
  m.fighters[0].body = body;
  const anim = new Animator();
  let torso = 0;
  for (let t = 0; t < 80; t++) {
    m.tick++;
    torso = fig(anim.update(m), 0).pose.a.torso;
  }
  return torso;
}

describe('sichtbare folgen', () => {
  test('bild: linksauslage tauscht vorderen fuß', () => {
    const m = createMatch('kickboxing', 'boxing', 1);
    const f = m.fighters[0];
    const ortho = stanceFor(f);
    f.stance = 'south';
    const south = stanceFor(f);
    expect(south.a.thighN).toBe(ortho.a.thighF);
    expect(south.a.thighF).toBe(ortho.a.thighN);
    expect(south.a.uArmN).toBe(ortho.a.uArmF);
    expect(south.a.shinN).toBe(ortho.a.shinF);
  });

  test('bild: hinken senkt das becken im gang', () => {
    expect(walkSpan(100)).toBeGreaterThan(walkSpan(0) + 2);
  });

  test('bild: körperschaden krümmt', () => {
    expect(settledTorso(100)).toBeGreaterThan(settledTorso(0) + 6);
  });

  test('bild: schwellung im gesicht aus der schwellung', () => {
    expect(fightLook({ stamina: 100, health: 100, swell: 80 }).bruise).toBe(0.8);
    expect(fightLook({ stamina: 100, health: 40 }).bruise).toBeCloseTo(0.3);
  });

  test('bild: herausdrehen gleitet und dreht die figur', () => {
    const m = createMatch('boxing', 'boxing', 1);
    const f = m.fighters[0];
    f.x = ARENA_LEFT + 4;
    m.fighters[1].x = ARENA_LEFT + 70;
    const anim = new Animator();
    anim.update(m);
    f.action = { kind: 'pivot', frame: 0, total: 20 };
    const xs: number[] = [];
    const turns: number[] = [];
    for (let i = 0; i < 20; i++) {
      f.action.frame = i;
      const p = fig(anim.update(m), 0);
      xs.push(p.ax);
      turns.push(p.turn);
    }
    expect(xs[10]).toBeGreaterThan(f.x + 30);
    expect(Math.min(...turns.map(Math.abs))).toBeLessThan(0.3);
  });
});

describe('hinweise kampftiefe', () => {
  const labels = (m: Match) => controlHints(m, 0).map((h) => h.label);

  test('hinweise: in den seilen steht w herausdrehen, sonst clinch', () => {
    const m = createMatch('boxing', 'boxing', 1);
    expect(labels(m)).toContain('Clinch');
    expect(labels(m)).not.toContain('Herausdrehen');
    m.fighters[0].x = ARENA_LEFT + 4;
    m.fighters[1].x = ARENA_LEFT + 90;
    expect(labels(m)).toContain('Herausdrehen');
    expect(labels(m)).not.toContain('Clinch');
    expect(controlHints(m, 0).find((h) => h.label === 'Herausdrehen')!.keys).toEqual(['W']);
    expect(controlHints(m, 0)).toHaveLength(4);
  });
});

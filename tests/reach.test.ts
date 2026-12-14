import { describe, expect, test } from 'vitest';
import { Animator, type RenderFigure } from '../src/render/animator';
import { NO_REACH, reachWeight, twoBone } from '../src/render/motion/reach';
import { BONES, solvePose } from '../src/render/skeleton';
import { enterGround } from '../src/sim/ground';
import { createMatch, stepMatch } from '../src/sim/match';
import type { Match } from '../src/sim/types';
import { IDLE, intent, place } from './helpers';

const rad = (d: number) => (d * Math.PI) / 180;
const end = (root: { x: number; y: number }, r: { a1: number; a2: number }, l1: number, l2: number) => ({
  x: root.x + l1 * Math.cos(rad(r.a1)) + l2 * Math.cos(rad(r.a2)),
  y: root.y + l1 * Math.sin(rad(r.a1)) + l2 * Math.sin(rad(r.a2)),
});
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe('twoBone', () => {
  test('erreichbare ziele genau, beide knickrichtungen', () => {
    const root = { x: 10, y: -5 };
    const target = { x: 50, y: 15 };
    const a = twoBone(root, target, 36, 34, 1);
    const b = twoBone(root, target, 36, 34, -1);
    expect(dist(end(root, a, 36, 34), target)).toBeLessThan(0.01);
    expect(dist(end(root, b, 36, 34), target)).toBeLessThan(0.01);
    expect(Math.abs(a.a1 - b.a1)).toBeGreaterThan(10);
  });

  test('unerreichbar: ganz gestreckt in richtung ziel', () => {
    const r = twoBone({ x: 0, y: 0 }, { x: 0, y: 300 }, 36, 34, 1);
    expect(r.a1).toBeCloseTo(90, 3);
    expect(r.a2).toBeCloseTo(90, 3);
  });

  test('ziel auf der wurzel: keine nan', () => {
    const r = twoBone({ x: 0, y: 0 }, { x: 0, y: 0 }, 36, 34, 1);
    expect(Number.isFinite(r.a1) && Number.isFinite(r.a2)).toBe(true);
  });
});

describe('reachWeight', () => {
  test('null weit vor dem treffer, eins im treffer, null nach dem schlag', () => {
    expect(reachWeight(0, 10, 3, 30)).toBe(0);
    expect(reachWeight(10, 10, 3, 30)).toBe(1);
    expect(reachWeight(12, 10, 3, 30)).toBe(1);
    expect(reachWeight(29, 10, 3, 30)).toBe(0);
    expect(reachWeight(8, 10, 3, 30)).toBeGreaterThan(0);
    expect(reachWeight(8, 10, 3, 30)).toBeLessThan(1);
  });

  test('ellbogen und knie bleiben, wie sie sind', () => {
    expect(NO_REACH.has('elbow')).toBe(true);
    expect(NO_REACH.has('knee')).toBe(true);
    expect(NO_REACH.has('jab')).toBe(false);
  });
});

/** Schlägt mit Taste `key` und gibt die Figuren im ersten Treffer-Bild zurück. */
function strikeFrame(x0: number, x1: number, key: 'light' | 'heavy'): { m: Match; figs: RenderFigure[] } {
  const m = createMatch('boxing', 'boxing', 3);
  const an = new Animator();
  place(m, x0, x1);
  for (let i = 0; i < 3; i++) {
    stepMatch(m, [IDLE, IDLE]);
    an.update(m);
  }
  for (let t = 0; t < 60; t++) {
    stepMatch(m, [t === 0 ? intent({}, { [key]: true }) : IDLE, IDLE]);
    const figs = an.update(m);
    const a = m.fighters[0].action;
    if (a.kind === 'strike' && a.frame === a.startup) return { m, figs };
  }
  throw new Error('kein treffer-bild');
}

function fistToHead(x0: number, x1: number): number {
  const { figs } = strikeFrame(x0, x1, 'light');
  const me = figs.find((f) => f.side === 0)!;
  const op = figs.find((f) => f.side === 1)!;
  const j = solvePose(me.pose, me.ax, me.ay, me.mirror);
  const o = solvePose(op.pose, op.ax, op.ay, op.mirror);
  return Math.min(dist(j.handN, o.head), dist(j.handF, o.head));
}

describe('treffer-ik im animator', () => {
  test('jab im treffer: faust an der kopfoberfläche', () => {
    expect(Math.abs(fistToHead(500, 570) - BONES.headR)).toBeLessThanOrEqual(8);
  });

  test('auch gespiegelt', () => {
    expect(Math.abs(fistToHead(570, 500) - BONES.headR)).toBeLessThanOrEqual(8);
  });

  test('außer reichweite: arm ganz gestreckt in richtung gegner', () => {
    const { figs } = strikeFrame(400, 700, 'light');
    const me = figs.find((f) => f.side === 0)!;
    const j = solvePose(me.pose, me.ax, me.ay, me.mirror);
    const reach = Math.max(dist(j.shoulder, j.handN), dist(j.shoulder, j.handF));
    expect(reach).toBeGreaterThan(BONES.uArm + BONES.fArm - 1);
  });

  test('außerhalb des schlags unverändert', () => {
    const m = createMatch('boxing', 'boxing', 3);
    const a = new Animator();
    const b = new Animator();
    place(m, 500, 570);
    for (let i = 0; i < 20; i++) {
      stepMatch(m, [IDLE, IDLE]);
      const fa = a.update(m);
      // ein zweiter Animator ohne Gegner-Bezug gibt es nicht; also: gleiche Eingabe, gleiches Bild, kein Treffer-Bezug
      const fb = b.update(m);
      expect(fa.map((f) => f.pose)).toEqual(fb.map((f) => f.pose));
    }
    expect(m.fighters[0].action.kind).not.toBe('strike');
  });
});

describe('clinch-hände', () => {
  test('wer innen ist, hat die hände am nacken des gegners', () => {
    const m = createMatch('muaythai', 'muaythai', 3);
    const an = new Animator();
    place(m, 560, 600);
    m.phase = 'clinch';
    m.clinch = { ticks: 0, idleTicks: 0, anchorX: 580, control: 100, pummelCd: [0, 0], pummelAt: [-1, -1], insideScored: [true, false] };
    let figs: RenderFigure[] = [];
    for (let t = 0; t < 40; t++) {
      figs = an.update(m);
      m.tick++;
    }
    const me = figs.find((f) => f.side === 0)!;
    const op = figs.find((f) => f.side === 1)!;
    const j = solvePose(me.pose, me.ax, me.ay, me.mirror);
    const o = solvePose(op.pose, op.ax, op.ay, op.mirror);
    expect(dist(j.handN, o.neck)).toBeLessThan(14);
    expect(dist(j.handF, o.neck)).toBeLessThan(14);
  });
});

describe('drehgrenze', () => {
  test('jedes bild gibt eine eigene haltung heraus (nie das objekt der feder)', () => {
    // am Boden (ohne Bein-IK) war die gezeigte Haltung früher das lebende Objekt der Feder
    const m = createMatch('bjj', 'boxing', 1);
    enterGround(m, 0, 'mount', 1);
    const an = new Animator();
    an.update(m);
    const a = an.update(m)[0].pose;
    const before = JSON.stringify(a);
    for (let i = 0; i < 10; i++) {
      m.tick++;
      expect(an.update(m)[0].pose).not.toBe(a);
    }
    expect(JSON.stringify(a)).toBe(before);
  });
});

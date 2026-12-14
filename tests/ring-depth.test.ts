import { describe, expect, test } from 'vitest';
import { emptyButtons, makeIntent, NO_INTENT, type Buttons, type Intent } from '../src/core/input';
import { GUARD_LINE, LINE_ARC, LINE_STRAIGHT, RING_DEPTH, SIDESTEP, offLine, planeDist, turnRate } from '../src/sim/depth';
import { frames } from '../src/sim/fighter';
import { enterClinch, stepClinch } from '../src/sim/grapple';
import { createMatch } from '../src/sim/match';
import { endRound, stepRoundBreak } from '../src/sim/outcome';
import { resolveStrike, stepDistance, walkSpeed } from '../src/sim/standup';
import { BODY_HOOK, CROSS, ELBOW, HOOK, JAB, KNEE, LOW_KICK, OVERHAND, ROUNDHOUSE, TEEP, UPPERCUT } from '../src/sim/styles/common';
import { STYLES } from '../src/sim/styles';
import type { Fighter, Match, MoveDef } from '../src/sim/types';

const idle: [Intent, Intent] = [NO_INTENT, NO_INTENT];

function hold(...keys: (keyof Buttons)[]): Buttons {
  const b = emptyButtons();
  for (const k of keys) b[k] = true;
  return b;
}

/** Angreifer (0) mit Schlag im Trefferfenster, Verteidiger (1) `dx` entfernt und `dz` versetzt. */
function strikeAt(m: Match, move: MoveDef, dx: number, dz: number): { att: Fighter; def: Fighter } {
  const [att, def] = m.fighters;
  att.x = 600;
  def.x = 600 + dx;
  def.z = dz;
  att.facing = 1;
  def.facing = -1;
  att.action = { kind: 'strike', move, frame: move.startup, startup: move.startup, total: move.startup + move.active + move.recovery, connected: false };
  return { att, def };
}

describe('raumtiefe: tiefe, linie, eindrehen', () => {
  test('neue kämpfer stehen auf tiefe 0 und schauen auf 0', () => {
    const m = createMatch('boxing', 'karate', 1);
    for (const f of m.fighters) {
      expect(f.z).toBe(0);
      expect(f.aim).toBe(0);
    }
    expect(RING_DEPTH).toBe(44);
    expect([LINE_STRAIGHT, LINE_ARC, GUARD_LINE]).toEqual([14, 44, 18]);
  });

  test('bogenschläge sind markiert, gerade nicht', () => {
    for (const mv of [HOOK, BODY_HOOK, OVERHAND, ROUNDHOUSE, LOW_KICK, ELBOW]) expect(mv.arc, mv.id).toBe(true);
    for (const mv of [JAB, CROSS, UPPERCUT, TEEP, KNEE]) expect(mv.arc ?? false, mv.id).toBe(false);
    // abgeleitete Stilschläge erben: Mawashi-Geri ist ein Roundhouse, Kizami-Zuki ein Jab
    expect(STYLES.karate.moves.l?.arc).toBe(true);
    expect(STYLES.karate.moves.j.arc ?? false).toBe(false);
  });

  test('gerader schlag geht neben der linie vorbei', () => {
    const m = createMatch('boxing', 'boxing', 1);
    const { att, def } = strikeAt(m, STYLES.boxing.moves.j, 70, 20);
    expect(offLine(att, def)).toBe(20);
    expect(resolveStrike(m, att, def)).toBe(false);
    expect(def.health).toBe(100);
    expect(m.events.some((e) => e.type === 'whiff' && e.text === 'VORBEI')).toBe(true);
  });

  test('bogenschlag trifft auch neben der linie', () => {
    const m = createMatch('boxing', 'boxing', 1);
    const hook = STYLES.boxing.moves.k.arc ? STYLES.boxing.moves.k : HOOK;
    const { att, def } = strikeAt(m, hook, 50, 30);
    expect(resolveStrike(m, att, def)).toBe(true);
    expect(def.health).toBeLessThan(100);
  });

  test('reichweite misst in der ebene', () => {
    const far = createMatch('boxing', 'boxing', 1);
    const a = strikeAt(far, JAB, 90, 40);
    a.att.aim = 40;
    expect(planeDist(a.att, a.def)).toBeCloseTo(Math.hypot(90, 40));
    expect(resolveStrike(far, a.att, a.def)).toBe(false);
    const near = createMatch('boxing', 'boxing', 1);
    const b = strikeAt(near, JAB, 90, 0);
    expect(resolveStrike(near, b.att, b.def)).toBe(true);
  });

  test('eindrehen mit der beinarbeit, nicht im schlag', () => {
    const m = createMatch('boxing', 'boxing', 1);
    const f = m.fighters[0];
    f.style = { ...f.style, stats: { ...f.style.stats, footwork: 0 } };
    expect(turnRate(f)).toBeCloseTo(1);
    f.style = { ...f.style, stats: { ...f.style.stats, footwork: 100 } };
    expect(turnRate(f)).toBeCloseTo(2.5);
    // im Stand dreht er sich ein
    m.fighters[1].z = 30;
    stepDistance(m, idle);
    expect(f.aim).toBeCloseTo(2.5);
    // im Schlag nicht
    const m2 = createMatch('boxing', 'boxing', 1);
    m2.fighters[1].z = 30;
    m2.fighters[0].action = { kind: 'strike', move: JAB, frame: 1, startup: 6, total: 20, connected: false };
    stepDistance(m2, idle);
    expect(m2.fighters[0].aim).toBe(0);
  });

  test('deckung aus der flanke hält nicht', () => {
    const m = createMatch('boxing', 'boxing', 1);
    const { att, def } = strikeAt(m, HOOK, 50, 0);
    att.z = 30;
    att.aim = 0;
    def.aim = 0;
    def.action = { kind: 'block' };
    resolveStrike(m, att, def);
    const hit = m.events.find((e) => e.type === 'hit');
    expect(hit?.text).toBe('FLANKE!');
    expect(def.action.kind).toBe('hitstun');
    // von vorn hält die Deckung
    const m2 = createMatch('boxing', 'boxing', 1);
    const f = strikeAt(m2, HOOK, 50, 0);
    f.att.z = 10;
    f.def.aim = 0;
    f.def.action = { kind: 'block' };
    resolveStrike(m2, f.att, f.def);
    expect(f.def.action.kind).toBe('blockstun');
  });

  test('auf den gegner zugehen schneidet den winkel ab, rückwärts nicht', () => {
    const m = createMatch('boxing', 'boxing', 1);
    const [a, b] = m.fighters;
    a.x = 400;
    b.x = 800;
    b.z = 30;
    stepDistance(m, [makeIntent(emptyButtons(), hold('right')), NO_INTENT]);
    expect(a.z).toBeCloseTo(0.35 * walkSpeed(a));
    const m2 = createMatch('boxing', 'boxing', 1);
    m2.fighters[0].x = 400;
    m2.fighters[1].x = 800;
    m2.fighters[1].z = 30;
    stepDistance(m2, [makeIntent(emptyButtons(), hold('left')), NO_INTENT]);
    expect(m2.fighters[0].z).toBe(0);
  });

  test('tiefe bleibt im ring', () => {
    const m = createMatch('boxing', 'boxing', 1);
    m.fighters[0].z = 80;
    m.fighters[1].z = -80;
    stepDistance(m, idle);
    expect(m.fighters[0].z).toBe(RING_DEPTH);
    expect(m.fighters[1].z).toBe(-RING_DEPTH);
  });

  test('clinch und boden: gemeinsame tiefe, nach dem lösen schaut man sich an', () => {
    const m = createMatch('boxing', 'boxing', 1);
    m.fighters[0].z = -30;
    m.fighters[1].z = 20;
    m.fighters[0].x = 600;
    m.fighters[1].x = 650;
    enterClinch(m, 0);
    for (const f of m.fighters) {
      expect(f.z).toBe(-5);
      expect(f.aim).toBe(-5);
    }
    // lösen: W halten, bis der Clinch bricht
    const away = makeIntent(emptyButtons(), hold('up', 'left'));
    for (let i = 0; i < 200 && m.phase === 'clinch'; i++) stepClinch(m, [away, NO_INTENT]);
    expect(m.phase).toBe('distance');
    for (const f of m.fighters) {
      expect(f.z).toBe(-5);
      expect(f.aim).toBe(-5);
    }
  });

  test('neue runde: tiefe und blick zurück auf 0', () => {
    const m = createMatch('boxing', 'boxing', 1);
    m.fighters[0].z = 30;
    m.fighters[0].aim = 12;
    m.fighters[1].z = -40;
    endRound(m);
    while (m.phase === 'roundBreak') stepRoundBreak(m);
    for (const f of m.fighters) {
      expect(f.z).toBe(0);
      expect(f.aim).toBe(0);
    }
  });
});

/** Spieler-Eingaben mit Flanken: jede Zeile sind die gehaltenen Tasten eines Ticks. */
class Keys {
  private prev = emptyButtons();
  next(...keys: (keyof Buttons)[]): Intent {
    const now = hold(...keys);
    const i = makeIntent(this.prev, now);
    this.prev = now;
    return i;
  }
}

function standoff(): Match {
  const m = createMatch('boxing', 'boxing', 1);
  m.fighters[0].x = 400;
  m.fighters[1].x = 800;
  return m;
}

/** Leertaste halten, dann W bzw. S tippen; läuft, bis der Seitschritt vorbei ist. */
function sidestep(m: Match, key: 'up' | 'down'): number {
  const k = new Keys();
  stepDistance(m, [k.next('block'), NO_INTENT]);
  stepDistance(m, [k.next('block', key), NO_INTENT]);
  let n = 1;
  while (m.fighters[0].action.kind === 'sidestep' && n < 60) {
    stepDistance(m, [k.next('block'), NO_INTENT]);
    n++;
  }
  return n;
}

describe('raumtiefe: seitschritt', () => {
  test('leertaste + w tritt nach hinten, + s nach vorn', () => {
    const back = standoff();
    const k = new Keys();
    stepDistance(back, [k.next('block'), NO_INTENT]);
    const st0 = back.fighters[0].stamina;
    stepDistance(back, [k.next('block', 'up'), NO_INTENT]);
    expect(back.fighters[0].action.kind).toBe('sidestep');
    expect(back.fighters[0].stamina).toBeLessThan(st0 - 2);
    const back2 = standoff();
    const n = sidestep(back2, 'up');
    expect(n).toBe(frames(back2.fighters[0], 12));
    expect(back2.fighters[0].z).toBeCloseTo(SIDESTEP);
    const front = standoff();
    sidestep(front, 'down');
    expect(front.fighters[0].z).toBeCloseTo(-SIDESTEP);
  });

  test('seitschritt meldet sich als ereignis (für den ton)', () => {
    const m = standoff();
    const k = new Keys();
    stepDistance(m, [k.next('block'), NO_INTENT]);
    m.events.length = 0;
    stepDistance(m, [k.next('block', 'up'), NO_INTENT]);
    const e = m.events.find((q) => q.type === 'sidestep');
    expect(e).toBeDefined();
    expect(e!.side).toBe(0);
    expect(e!.x).toBe(m.fighters[0].x);
  });

  test('w allein wechselt weiter die auslage, s allein duckt, leertaste allein blockt', () => {
    const a = standoff();
    stepDistance(a, [new Keys().next('up'), NO_INTENT]);
    expect(a.fighters[0].action.kind).toBe('switch');
    const b = standoff();
    stepDistance(b, [new Keys().next('down'), NO_INTENT]);
    expect(b.fighters[0].action.kind).toBe('duck');
    const c = standoff();
    stepDistance(c, [new Keys().next('block'), NO_INTENT]);
    expect(c.fighters[0].action.kind).toBe('block');
  });

  test('seitschritt an der ringkante bleibt an der kante und kostet trotzdem', () => {
    const m = standoff();
    m.fighters[0].z = RING_DEPTH;
    const k = new Keys();
    stepDistance(m, [k.next('block'), NO_INTENT]);
    const st0 = m.fighters[0].stamina;
    stepDistance(m, [k.next('block', 'up'), NO_INTENT]);
    expect(m.fighters[0].action.kind).toBe('sidestep');
    expect(m.fighters[0].stamina).toBeLessThan(st0 - 2);
    expect(m.fighters[0].z).toBe(RING_DEPTH);
  });

  test('nach dem seitschritt schaut man auf den gegner', () => {
    const m = standoff();
    m.fighters[1].z = 10;
    m.fighters[1].aim = 10;
    sidestep(m, 'down');
    expect(m.fighters[0].aim).toBe(10);
  });

  test('seitschritt weicht geraden schlägen aus', () => {
    const m = createMatch('boxing', 'boxing', 1);
    const { att, def } = strikeAt(m, JAB, 70, 20);
    def.action = { kind: 'sidestep', dir: 1, frame: 6, total: 12 };
    expect(resolveStrike(m, att, def)).toBe(false);
    expect(m.events.some((e) => e.type === 'whiff' && e.text === 'SEITSCHRITT')).toBe(true);
  });

  test('bogenschlag erwischt den seitschritt als konter', () => {
    const m = createMatch('boxing', 'boxing', 1);
    const { att, def } = strikeAt(m, HOOK, 50, 20);
    def.action = { kind: 'sidestep', dir: 1, frame: 6, total: 12 };
    expect(resolveStrike(m, att, def)).toBe(true);
    expect(m.events.some((e) => e.type === 'counter')).toBe(true);
  });

  test('sprawl mit gehaltener leertaste: w wechselt nicht die auslage', () => {
    const m = standoff();
    const k = new Keys();
    stepDistance(m, [k.next('block'), NO_INTENT]);
    const pressedAt = m.fighters[0].blockPressedAt;
    stepDistance(m, [k.next('block', 'up'), NO_INTENT]);
    expect(m.fighters[0].action.kind).not.toBe('switch');
    expect(m.fighters[0].stance).toBe('ortho');
    expect(m.fighters[0].blockPressedAt).toBe(pressedAt);
  });
});

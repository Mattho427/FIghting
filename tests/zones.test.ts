import { AiController } from '../src/ai/ai';
import { NO_INTENT } from '../src/core/input';
import { random } from '../src/core/rng';
import { ARENA_LEFT } from '../src/sim/constants';
import { applyHit } from '../src/sim/damage';
import { regenStamina } from '../src/sim/fighter';
import { enterGround } from '../src/sim/ground';
import { createMatch, stepMatch } from '../src/sim/match';
import { checkFinish } from '../src/sim/outcome';
import { resolveStrike, walkSpeed } from '../src/sim/standup';
import type { Fighter, Match, MatchEvent, MoveDef, StyleId } from '../src/sim/types';
import { maxStamina } from '../src/sim/zones';

const idle: [typeof NO_INTENT, typeof NO_INTENT] = [NO_INTENT, NO_INTENT];

/** Kampf mit Angreifer (Seite 0) und Verteidiger (Seite 1). */
function fight(a: StyleId = 'muaythai', b: StyleId = 'boxing', damageScale = 1): Match {
  return createMatch(a, b, 1, { damageScale });
}

/** Lässt `att` den Schlag genau im Trefferfenster haben, Gegner `dist` entfernt. */
function strikeAt(m: Match, move: MoveDef, dist: number, x = 600): { att: Fighter; def: Fighter } {
  const att = m.fighters[0];
  const def = m.fighters[1];
  att.x = x;
  def.x = x + dist;
  att.facing = 1;
  def.facing = -1;
  att.action = { kind: 'strike', move, frame: move.startup, startup: move.startup, total: move.startup + move.active + move.recovery, connected: false };
  return { att, def };
}

/** Schaden eines Treffers aus Abstand `k`·Reichweite. */
function damageAt(move: (m: Match) => MoveDef, k: number): { dmg: number; events: MatchEvent[] } {
  const m = fight('boxing', 'boxing');
  const mv = move(m);
  const { att, def } = strikeAt(m, mv, mv.reach * k);
  resolveStrike(m, att, def);
  return { dmg: 100 - def.health, events: m.events };
}

/** Saat, bei der der nächste Zufallswert unter `p` liegt. */
function seedBelow(p: number): number {
  for (let s = 1; ; s++) if (random({ seed: s }) < p) return s;
}

describe('trefferzonen', () => {
  test('zone: lowkick füllt bein, nicht körper oder kopf', () => {
    const m = fight();
    applyHit(m, 0, m.fighters[0].style.moves.downL!, 1, { blocked: false, counter: false });
    const d = m.fighters[1];
    expect(d.leg).toBeCloseTo(14, 5);
    expect(d.body).toBe(0);
    expect(d.swell).toBe(0);
  });

  test('zone: bein macht langsamer', () => {
    const f = fight().fighters[1];
    const fresh = walkSpeed(f);
    f.leg = 100;
    expect(walkSpeed(f)).toBeCloseTo(fresh * 0.65, 5);
  });

  test('zone: bein knickt weg ab 85', () => {
    const m = fight();
    m.fighters[1].leg = 80;
    applyHit(m, 0, m.fighters[0].style.moves.downL!, 1, { blocked: false, counter: false });
    expect(m.events.some((e) => e.type === 'legBuckle' && e.text === 'BEIN KNICKT WEG!')).toBe(true);
    checkFinish(m);
    expect(m.phase).toBe('knockdown');
  });

  test('zone: geblockter lowkick knickt nichts weg und zählt 30 %', () => {
    const m = fight();
    m.fighters[1].leg = 80;
    applyHit(m, 0, m.fighters[0].style.moves.downL!, 1, { blocked: true, counter: false });
    expect(m.fighters[1].leg).toBeCloseTo(84.2, 5);
    checkFinish(m);
    expect(m.phase).toBe('distance');
  });

  test('zone: körperschaden senkt maximale ausdauer', () => {
    const f = fight().fighters[1];
    f.body = 100;
    expect(maxStamina(f)).toBe(65);
    f.stamina = 60;
    for (let i = 0; i < 400; i++) regenStamina(f);
    expect(f.stamina).toBeCloseTo(65, 5);
  });

  test('zone: lebertreffer verzögert', () => {
    const m = fight('boxing', 'muaythai');
    m.rng = { seed: seedBelow(0.55) };
    m.fighters[1].body = 95;
    applyHit(m, 0, m.fighters[0].style.moves.downK!, 1, { blocked: false, counter: false });
    checkFinish(m);
    expect(m.phase).toBe('distance');
    const seen: MatchEvent[] = [];
    for (let i = 0; i < 19; i++) {
      stepMatch(m, idle);
      seen.push(...m.events);
    }
    expect(m.phase).toBe('distance');
    stepMatch(m, idle);
    seen.push(...m.events);
    expect(m.phase).toBe('knockdown');
    expect(seen.some((e) => e.type === 'liverShot' && e.text === 'LEBERTREFFER!')).toBe(true);
  });

  test('zone: lebertreffer verfällt außerhalb des stands', () => {
    const m = fight('boxing', 'muaythai');
    m.rng = { seed: seedBelow(0.55) };
    m.fighters[1].body = 95;
    applyHit(m, 0, m.fighters[0].style.moves.downK!, 1, { blocked: false, counter: false });
    expect(m.fighters[1].liverAt).toBeGreaterThan(0);
    enterGround(m, 0, 'mount', 1);
    const seen: MatchEvent[] = [];
    for (let i = 0; i < 25; i++) {
      stepMatch(m, idle);
      seen.push(...m.events);
    }
    expect(seen.some((e) => e.type === 'liverShot' || e.type === 'knockdown')).toBe(false);
    expect(m.fighters[1].liverAt).toBe(-1);
  });

  test('zone: schwellung verstärkt benommenheit', () => {
    const daze = (swell: number) => {
      const m = fight('boxing', 'boxing');
      m.fighters[1].swell = swell;
      applyHit(m, 0, m.fighters[0].style.moves.k, 1, { blocked: false, counter: false });
      return m.fighters[1].daze;
    };
    expect(daze(100) / daze(0)).toBeCloseTo(1.3, 5);
  });
});

describe('abstand und wucht', () => {
  test('abstand: spitze streift', () => {
    const full = damageAt((m) => m.fighters[0].style.moves.k, 0.7);
    const tip = damageAt((m) => m.fighters[0].style.moves.k, 0.95);
    expect(tip.dmg / full.dmg).toBeCloseTo(0.65, 5);
    const hit = tip.events.find((e) => e.type === 'hit');
    expect(hit?.glancing).toBe(true);
    expect(hit?.text).toBe('GESTREIFT');
    expect(full.events.find((e) => e.type === 'hit')?.glancing).toBeFalsy();
  });

  test('abstand: zu nah gestaucht, haken nicht', () => {
    const cross = (k: number) => damageAt((m) => m.fighters[0].style.moves.k, k).dmg;
    const hook = (k: number) => damageAt((m) => m.fighters[0].style.moves.l!, k).dmg;
    expect(cross(0.3) / cross(0.7)).toBeCloseTo(0.7, 5);
    expect(hook(0.3) / hook(0.7)).toBeCloseTo(1, 5);
  });

  test('seile: in den seilen 10 % mehr schaden und halbe erholung', () => {
    const m1 = fight('boxing', 'boxing');
    const mv = m1.fighters[0].style.moves.k;
    // Verteidiger links an der Grenze, Angreifer rechts davon
    const a1 = m1.fighters[0];
    const d1 = m1.fighters[1];
    d1.x = ARENA_LEFT + 4;
    a1.x = d1.x + mv.reach * 0.7;
    a1.facing = -1;
    d1.facing = 1;
    a1.action = { kind: 'strike', move: mv, frame: mv.startup, startup: mv.startup, total: 40, connected: false };
    resolveStrike(m1, a1, d1);
    const center = damageAt((m) => m.fighters[0].style.moves.k, 0.7).dmg;
    expect((100 - d1.health) / center).toBeCloseTo(1.1, 5);

    const regenGain = (atRopes: boolean) => {
      const m = fight('boxing', 'boxing');
      const [a, d] = m.fighters;
      d.x = atRopes ? ARENA_LEFT + 4 : 500;
      a.x = d.x + 200;
      d.stamina = 50;
      stepMatch(m, idle);
      return d.stamina - 50;
    };
    expect(regenGain(true) / regenGain(false)).toBeCloseTo(0.5, 5);
  });

  test('pause: bein und körper sinken um 8, eis nimmt 10 schwellung', () => {
    const m = fight();
    const d = m.fighters[1];
    d.leg = 50;
    d.body = 50;
    d.swell = 50;
    m.roundTicks = m.config.roundTicks - 1;
    stepMatch(m, idle);
    expect(m.phase).toBe('roundBreak');
    for (let i = 0; i < m.config.breakTicks + 2 && m.phase === 'roundBreak'; i++) stepMatch(m, idle);
    expect(m.round).toBe(2);
    expect(d.leg).toBe(42);
    expect(d.body).toBe(42);
    expect(d.swell).toBe(40);
    expect(d.stamina).toBeLessThanOrEqual(maxStamina(d));
  });

  test('sparring: zonen wachsen halb so schnell', () => {
    const m = fight('muaythai', 'boxing', 0.5);
    applyHit(m, 0, m.fighters[0].style.moves.downL!, 1, { blocked: false, counter: false });
    expect(m.fighters[1].leg).toBeCloseTo(7, 5);
  });

  test('bestimmtheit: gleiche saat, gleiche eingaben, gleicher kampf', () => {
    const run = () => {
      const m = createMatch('muaythai', 'boxing', 7);
      const ai0 = new AiController(50);
      const ai1 = new AiController(92);
      const log: string[] = [];
      for (let t = 0; t < 3000 && !m.result; t++) {
        stepMatch(m, [ai0.decide(m, 0), ai1.decide(m, 1)]);
        for (const e of m.events) log.push(`${m.tick}:${e.type}`);
      }
      const f = m.fighters.map((x) => [x.leg, x.body, x.swell].map((v) => v.toFixed(6)).join('/'));
      return { log: log.join(','), f: f.join('|') };
    };
    const a = run();
    const b = run();
    expect(b.f).toBe(a.f);
    expect(b.log).toBe(a.log);
  });
});

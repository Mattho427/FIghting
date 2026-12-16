import { describe, expect, test } from 'vitest';
import { NO_INTENT, emptyButtons, makeIntent, type Buttons, type Intent } from '../src/core/input';
import { AiController } from '../src/ai/ai';
import { createMatch, stepMatch } from '../src/sim/match';
import { resolveStrike, startStrike } from '../src/sim/standup';
import { takedownChance, takedownDamage } from '../src/sim/grapple';
import { VENUES, VENUE_ORDER, arenaLeft, arenaRight, venueOf, type VenueId } from '../src/sim/venue';
import type { Match, MatchEvent, MoveDef, StyleId } from '../src/sim/types';

function press(...keys: (keyof Buttons)[]): Intent {
  const now = emptyButtons();
  for (const k of keys) now[k] = true;
  return makeIntent(emptyButtons(), now);
}

function place(m: Match, x0: number, x1: number): void {
  m.fighters[0].x = x0;
  m.fighters[1].x = x1;
  m.fighters[0].facing = x1 > x0 ? 1 : -1;
  m.fighters[1].facing = x1 > x0 ? -1 : 1;
}

function run(m: Match, first: Intent, ticks: number): MatchEvent[] {
  const seen: MatchEvent[] = [];
  stepMatch(m, [first, NO_INTENT]);
  seen.push(...m.events);
  for (let i = 0; i < ticks; i++) {
    stepMatch(m, [NO_INTENT, NO_INTENT]);
    seen.push(...m.events);
  }
  return seen;
}

const at = (venue: VenueId, a: StyleId = 'muaythai', b: StyleId = 'boxing', seed = 1) => createMatch(a, b, seed, { venue });
const kickOf = (m: Match, side: 0 | 1): MoveDef => Object.values(m.fighters[side].style.moves).find((mv) => mv && mv.kind === 'kick')!;

describe('schauplätze', () => {
  test('ohne ort ist es der ring mit den alten grenzen', () => {
    const m = createMatch('boxing', 'judo', 1);
    expect(venueOf(m).id).toBe('ring');
    expect(arenaLeft(m)).toBe(140);
    expect(arenaRight(m)).toBe(1140);
    expect(VENUE_ORDER[0]).toBe('ring');
    expect(VENUE_ORDER).toHaveLength(6);
  });

  test('ki-kampf: an jedem ort bleiben beide in den grenzen und getrennt', () => {
    for (const id of VENUE_ORDER) {
      const m = at(id, 'wrestling', 'muaythai', 3);
      const ai0 = new AiController(11);
      const ai1 = new AiController(17);
      for (let t = 0; t < 3000 && !m.result; t++) {
        stepMatch(m, [ai0.decide(m, 0), ai1.decide(m, 1)]);
        for (const f of m.fighters) {
          expect(f.x).toBeGreaterThanOrEqual(arenaLeft(m) - 0.001);
          expect(f.x).toBeLessThanOrEqual(arenaRight(m) + 0.001);
        }
        if (m.phase === 'distance') expect(Math.abs(m.fighters[0].x - m.fighters[1].x)).toBeGreaterThanOrEqual(51.99);
      }
    }
  });

  test('käfig: am gitter kein herausdrehen, w wechselt die auslage', () => {
    const m = at('cage');
    place(m, arenaLeft(m) + 4, arenaLeft(m) + 80);
    const seen = run(m, press('up'), 30);
    expect(seen.some((e) => e.type === 'pivot')).toBe(false);
    expect(seen.some((e) => e.type === 'stanceSwitch')).toBe(true);
  });

  test('käfig: takedown gegen einen gegner am gitter wahrscheinlicher', () => {
    const m = at('cage', 'boxing', 'boxing');
    const td = m.fighters[0].style.grappling.shoot;
    const [a, b] = m.fighters;
    place(m, 600, 700);
    const free = takedownChance(a, b, td, true, 0, m);
    place(m, arenaRight(m) - 150, arenaRight(m) - 2);
    expect(takedownChance(a, b, td, true, 0, m)).toBeCloseTo(free + VENUES.cage.fenceTakedown, 6);
    const ring = at('ring', 'boxing', 'boxing');
    place(ring, arenaRight(ring) - 150, arenaRight(ring) - 2);
    expect(takedownChance(ring.fighters[0], ring.fighters[1], td, true, 0, ring)).toBeCloseTo(free, 6);
  });

  test('parkhaus: würfe auf beton tun mehr weh', () => {
    const td = at('ring', 'judo', 'boxing').fighters[0].style.grappling.shoot;
    expect(takedownDamage(at('ring'), td)).toBe(td.damage);
    expect(takedownDamage(at('garage'), td)).toBeCloseTo(td.damage * VENUES.garage.slam, 6);
  });

  test('käfig: knie gegen einen gegner am gitter härter', () => {
    const hit = (venue: VenueId, x1: number) => {
      const m = at(venue, 'muaythai', 'boxing');
      const knee = Object.values(m.fighters[0].style.moves).find((mv) => mv && mv.kind === 'knee')!;
      const [a, b] = m.fighters;
      place(m, x1 - 40, x1);
      startStrike(a, knee);
      a.action = { ...a.action, frame: (a.action as { startup: number }).startup } as typeof a.action;
      const h = b.health;
      resolveStrike(m, a, b);
      return h - b.health;
    };
    const free = hit('cage', 700);
    const fence = hit('cage', VENUES.cage.right - 2);
    const ringFence = hit('ring', VENUES.ring.right - 2);
    expect(fence / ringFence).toBeCloseTo(VENUES.cage.fenceKnee, 2);
    expect(free).toBeGreaterThan(0);
  });

  test('parkhaus: gegen ein auto gedrückt kostet ausdauer, alarm höchstens alle 90 ticks', () => {
    const m = at('garage');
    const [a, b] = m.fighters;
    place(m, arenaRight(m) - 60, arenaRight(m) - 2);
    const jab = a.style.moves.j;
    const hitOnce = () => {
      startStrike(a, jab);
      a.action = { ...a.action, frame: (a.action as { startup: number }).startup } as typeof a.action;
      b.action = { kind: 'idle' };
      const st = b.stamina;
      m.events = [];
      resolveStrike(m, a, b);
      return { lost: st - b.stamina, alarm: m.events.some((e) => e.type === 'carAlarm') };
    };
    const first = hitOnce();
    expect(first.lost).toBeGreaterThanOrEqual(VENUES.garage.carStamina);
    expect(first.alarm).toBe(true);
    m.tick += 10;
    expect(hitOnce().alarm).toBe(false);
    m.tick += 90;
    expect(hitOnce().alarm).toBe(true);
    // in der mitte kein auto
    place(m, 600, 660);
    m.tick += 200;
    expect(hitOnce().alarm).toBe(false);
  });

  test('dach: tritte rutschen manchmal weg, schläge nie', () => {
    let slips = 0;
    let punchSlips = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const m = at('roof', 'muaythai', 'boxing', seed);
      place(m, 500, 700);
      if (run(m, press('kick'), 3).some((e) => e.type === 'slip')) slips++;
      const p = at('roof', 'muaythai', 'boxing', seed);
      place(p, 500, 700);
      if (run(p, press('light'), 3).some((e) => e.type === 'slip')) punchSlips++;
    }
    expect(slips).toBeGreaterThan(1);
    expect(slips).toBeLessThan(20);
    expect(punchSlips).toBe(0);
    // im ring nie
    const r = at('ring');
    place(r, 500, 700);
    expect(run(r, press('kick'), 3).some((e) => e.type === 'slip')).toBe(false);
    // nach dem rutschen stolpert man
    for (let seed = 1; seed <= 60; seed++) {
      const m = at('roof', 'muaythai', 'boxing', seed);
      place(m, 500, 700);
      if (run(m, press('kick'), 1).some((e) => e.type === 'slip')) {
        expect(m.fighters[0].action.kind).toBe('stumble');
        break;
      }
    }
    expect(kickOf(r, 0)).toBeDefined();
  });

  test('lagerhalle: am rand schubst die menge zurück, höchstens alle 120 ticks', () => {
    const m = at('warehouse');
    place(m, arenaLeft(m) + 3, arenaLeft(m) + 200);
    const seen = run(m, NO_INTENT, 2);
    expect(seen.filter((e) => e.type === 'shove')).toHaveLength(1);
    expect(m.fighters[0].x).toBeGreaterThan(arenaLeft(m) + 25);
    m.fighters[0].x = arenaLeft(m) + 3;
    m.fighters[0].action = { kind: 'idle' };
    expect(run(m, NO_INTENT, 30).some((e) => e.type === 'shove')).toBe(false);
    m.fighters[0].x = arenaLeft(m) + 3;
    m.fighters[0].action = { kind: 'idle' };
    expect(run(m, NO_INTENT, 120).some((e) => e.type === 'shove')).toBe(true);
  });

  test('schiff: eng, der boden schwankt beide in dieselbe richtung', () => {
    const m = at('ship');
    expect(arenaRight(m) - arenaLeft(m)).toBeLessThan(700);
    place(m, 600, 700);
    const x0 = m.fighters[0].x;
    run(m, NO_INTENT, 100);
    const drift = m.fighters[0].x - x0;
    expect(Math.abs(drift)).toBeGreaterThan(10);
    expect(Math.sign(m.fighters[1].x - 700)).toBe(Math.sign(drift));
    const r = at('ring');
    place(r, 600, 700);
    run(r, NO_INTENT, 100);
    expect(r.fighters[0].x).toBe(600);
    // wer rückwärts an die bordwand läuft, bleibt drin
    const w = at('ship');
    place(w, arenaLeft(w) + 5, arenaLeft(w) + 120);
    const back = press('left');
    for (let i = 0; i < 60; i++) {
      stepMatch(w, [{ ...back, pressed: emptyButtons() }, NO_INTENT]);
      expect(w.fighters[0].x).toBeGreaterThanOrEqual(arenaLeft(w));
    }
    expect(w.fighters[0].x).toBeLessThan(arenaLeft(w) + 3);
  });
});

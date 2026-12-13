import { describe, expect, test } from 'vitest';
import { ARENA_LEFT, ARENA_RIGHT, CLINCH_IDLE_BREAK } from '../src/sim/constants';
import { INSIDE, clinchBreakHold, controlOf, enterClinch, takedownChance } from '../src/sim/grapple';
import { createMatch } from '../src/sim/match';
import type { Match } from '../src/sim/types';
import { intent, place, run, tap } from './helpers';

/** Seite 0 links (blickt nach rechts), Seite 1 rechts. */
function clinch(a = 'wrestling', b = 'boxing', by?: 0 | 1): Match {
  const m = createMatch(a as never, b as never, 3);
  place(m, 600, 646);
  enterClinch(m, by);
  return m;
}

const pummelAmount = (clinchStat: number) => 14 * (0.6 + clinchStat / 125);

describe('clinch: griffkampf um die innenposition', () => {
  test('clinch: richtung gegner tippen schiebt control zu sich', () => {
    const m = clinch();
    run(m, 1, tap({ right: true }));
    expect(m.clinch!.control).toBeCloseTo(pummelAmount(m.fighters[0].style.stats.clinch), 6);
    const n = clinch();
    run(n, 1, undefined, tap({ left: true }));
    expect(n.clinch!.control).toBeCloseTo(-pummelAmount(n.fighters[1].style.stats.clinch), 6);
  });

  test('clinch: nach dem pummeln 12 ticks pause', () => {
    const m = clinch();
    run(m, 1, tap({ right: true }));
    const once = m.clinch!.control;
    run(m, 5);
    run(m, 1, tap({ right: true }));
    expect(m.clinch!.control).toBeLessThan(once);
    run(m, 8);
    const before = m.clinch!.control;
    run(m, 1, tap({ right: true }));
    expect(m.clinch!.control).toBeGreaterThan(before + 5);
  });

  test('clinch: pummeln kostet 2 ausdauer', () => {
    const m = clinch('boxing', 'boxing');
    for (const f of m.fighters) f.stamina = 80;
    run(m, 1, tap({ right: true }));
    expect(m.fighters[0].stamina).toBeLessThan(m.fighters[1].stamina - 1);
    expect(m.clinch!.pummelAt[0]).toBe(m.tick);
  });

  test('clinch: wer den clinch eröffnet, beginnt mit 20', () => {
    expect(clinch('boxing', 'boxing', 0).clinch!.control).toBe(20);
    expect(clinch('boxing', 'boxing', 1).clinch!.control).toBe(-20);
    expect(clinch('boxing', 'boxing').clinch!.control).toBe(0);
    // über den echten Griff zum Clinch
    const m = createMatch('boxing', 'bjj', 1);
    place(m, 500, 570);
    run(m, 20, tap({ grab: true }));
    expect(m.phase).toBe('clinch');
    expect(m.clinch!.control).toBeGreaterThan(15);
  });

  test('clinch: pummeln während eines schlags wirkt nicht', () => {
    const m = clinch();
    run(m, 1, tap({ light: true }));
    expect(m.fighters[0].action.kind).toBe('strike');
    const st = m.fighters[0].stamina;
    run(m, 1, tap({ right: true }));
    expect(m.clinch!.control).toBe(0);
    expect(m.fighters[0].stamina).toBeGreaterThanOrEqual(st - 0.001);
  });

  test('clinch: control geht ohne pummeln langsam zur mitte', () => {
    const m = clinch();
    m.clinch!.control = 80;
    run(m, 100);
    expect(m.clinch!.control).toBeLessThan(60);
    expect(m.clinch!.control).toBeGreaterThan(40);
  });

  test('clinch: innenposition gibt einmal 1 punkt und das ereignis inside', () => {
    const m = clinch();
    m.clinch!.control = INSIDE - 2;
    const before = m.score[0][0];
    const ev = run(m, 1, tap({ right: true }));
    expect(ev.filter((e) => e.type === 'inside' && e.side === 0).length).toBe(1);
    expect(m.score[0][0]).toBe(before + 1);
    expect(m.rounds[0].grapple[0]).toBe(1);
    // noch einmal drücken, schon innen: kein zweiter Punkt
    run(m, 12);
    const again = run(m, 1, tap({ right: true }));
    expect(again.some((e) => e.type === 'inside')).toBe(false);
    expect(m.score[0][0]).toBe(before + 1);
  });

  test('clinch: knapp über 50 halten sammelt keine punkte, erst nach einem echten umschwung wieder', () => {
    const m = clinch();
    // immer dann tippen, wenn die Kontrolle unter 50 zurückgefallen ist
    for (let t = 0; t < 300 && m.phase === 'clinch'; t++) {
      const want = controlOf(m, 0) * 100 < INSIDE && m.clinch!.pummelCd[0] === 0;
      run(m, 1, want ? tap({ right: true }) : undefined);
    }
    expect(m.phase).toBe('clinch');
    expect(m.rounds[0].grapple[0]).toBe(1);
    // der Gegner drückt die Kontrolle bis über die Mitte zurück: dann zählt die Innenposition wieder
    m.clinch!.control = -5;
    for (let t = 0; t < 60 && controlOf(m, 0) * 100 < INSIDE; t++) {
      run(m, 1, m.clinch!.pummelCd[0] === 0 ? tap({ right: true }) : undefined);
    }
    expect(m.rounds[0].grapple[0]).toBe(2);
  });

  test('clinch: innen trifft härter', () => {
    const loss = (control: number) => {
      const m = clinch('muaythai', 'boxing');
      m.clinch!.control = control;
      run(m, 30, tap({ kick: true }));
      return 100 - m.fighters[1].health;
    };
    expect(loss(80)).toBeGreaterThan(loss(0));
    expect(loss(0)).toBeGreaterThan(loss(-80));
  });

  test('clinch: innen wirft leichter', () => {
    const m = clinch('boxing', 'wrestling');
    const [a, d] = m.fighters;
    const td = a.style.grappling.clinchTakedown;
    expect(takedownChance(a, d, td, false, 1)).toBeGreaterThan(takedownChance(a, d, td, false, 0));
    expect(takedownChance(a, d, td, false, 0)).toBeGreaterThan(takedownChance(a, d, td, false, -1));
    // mit Abwehr: der Ringer greift an (der Boxer läge an der Untergrenze)
    const td2 = d.style.grappling.clinchTakedown;
    expect(takedownChance(d, a, td2, true, 1)).toBeGreaterThan(takedownChance(d, a, td2, true, -1));
    expect(controlOf(m, 0)).toBe(0);
    m.clinch!.control = 60;
    expect(controlOf(m, 0)).toBeCloseTo(0.6);
    expect(controlOf(m, 1)).toBeCloseTo(-0.6);
  });

  test('clinch: kontrolliert braucht länger zum lösen', () => {
    const m = clinch('boxing', 'boxing');
    const [a, b] = m.fighters;
    const base = clinchBreakHold(a, b);
    expect(clinchBreakHold(a, b, -1)).toBeCloseTo(base * 1.5);
    expect(clinchBreakHold(a, b, 1)).toBeCloseTo(base * 0.7);
    // im Spiel: Seite 1 kontrolliert (control +90) hält weg und ist nach der normalen Haltezeit noch im Clinch
    m.clinch!.control = 90;
    run(m, Math.ceil(base) + 2, undefined, intent({ right: true }));
    expect(m.phase).toBe('clinch');
  });

  test('clinch: innenposition schiebt in die seile und hört an der grenze auf', () => {
    const m = clinch();
    m.clinch!.control = 100;
    const x0 = m.clinch!.anchorX;
    run(m, 40);
    expect(m.clinch!.anchorX).toBeCloseTo(x0 + 20, 6);
    // weiter drücken bis an die Grenze
    run(m, 1200, (t) => (t % 13 === 0 ? intent({}, { right: true }) : intent()), (t) => (t % 50 === 0 ? intent({}, { light: true }) : intent()));
    for (const f of m.fighters) {
      expect(f.x).toBeGreaterThanOrEqual(ARENA_LEFT);
      expect(f.x).toBeLessThanOrEqual(ARENA_RIGHT);
    }
    expect(m.fighters[1].x).toBeGreaterThan(ARENA_RIGHT - 30);
  });

  test('clinch: nur pummeln – der ringrichter trennt nach CLINCH_IDLE_BREAK', () => {
    const m = clinch('boxing', 'boxing');
    const pummel = (t: number) => (t % 13 === 0 ? intent({}, { right: true }) : intent());
    const ev = run(m, CLINCH_IDLE_BREAK + 5, pummel, (t) => (t % 13 === 6 ? intent({}, { left: true }) : intent()));
    expect(ev.some((e) => e.type === 'refBreak')).toBe(true);
  });
});

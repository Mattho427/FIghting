import { describe, expect, test } from 'vitest';
import { FIGHT_STYLES, STYLES, STYLE_ORDER } from '../src/sim/styles';
import { createMatch } from '../src/sim/match';
import { resolveStrike, startStrike } from '../src/sim/standup';
import type { MoveDef, StyleDef, StyleId } from '../src/sim/types';
import { aiFight } from './aifight';

const NEW: StyleId[] = ['capoeira', 'taekwondo', 'sambo', 'kungfu'];
const strikes = (s: StyleDef): MoveDef[] => Object.values(s.moves).filter((m): m is MoveDef => !!m);

describe('neue stile', () => {
  test('alle elf stile kämpfbar, die sieben gym-stile bleiben vorne', () => {
    expect(FIGHT_STYLES).toHaveLength(11);
    expect(FIGHT_STYLES.slice(0, 7)).toEqual(STYLE_ORDER);
    expect(STYLE_ORDER).toHaveLength(7);
    for (const id of NEW) {
      const s = STYLES[id];
      expect(s.id).toBe(id);
      expect(FIGHT_STYLES).toContain(id);
      expect(s.moves.j && s.moves.k && s.moves.l).toBeTruthy();
      for (const mv of strikes(s)) {
        expect(mv.startup, `${id} ${mv.id}`).toBeGreaterThan(0);
        expect(mv.reach, `${id} ${mv.id}`).toBeGreaterThan(40);
      }
      for (const v of Object.values(s.stats)) expect(v).toBeGreaterThanOrEqual(0);
    }
  });

  test('capoeira: der drehtritt betäubt am stärksten von allen stand-techniken', () => {
    const meia = strikes(STYLES.capoeira).find((m) => m.spin)!;
    expect(meia).toBeDefined();
    const all = FIGHT_STYLES.flatMap((id) => [STYLES[id].moves.j, STYLES[id].moves.k, STYLES[id].moves.l, STYLES[id].moves.downK, STYLES[id].moves.downL]).filter((m): m is MoveDef => !!m);
    expect(meia.daze).toBe(Math.max(...all.map((m) => m.daze)));
    expect(STYLES.capoeira.stats.footwork).toBeGreaterThanOrEqual(90);
  });

  test('taekwondo: fast nur tritte, darunter drehtritt und axttritt', () => {
    const s = STYLES.taekwondo;
    const kicks = [s.moves.k, s.moves.l, s.moves.downK, s.moves.downL].filter((m) => m?.kind === 'kick');
    expect(kicks.length).toBeGreaterThanOrEqual(4);
    expect(strikes(s).some((m) => m.spin)).toBe(true);
    expect(strikes(s).some((m) => m.anim === 'axeKick')).toBe(true);
  });

  test('sambo: würfe landen oben in side control oder mount', () => {
    const g = STYLES.sambo.grappling;
    expect(g.clinchTakedown.kind).toBe('throw');
    expect(['sideControl', 'mount']).toContain(g.clinchTakedown.result.position);
    expect(g.clinchTakedown.result.attackerTop).toBe(true);
    expect(STYLES.sambo.stats.throws).toBeGreaterThanOrEqual(85);
    expect(STYLES.sambo.submissions.length).toBeGreaterThan(0);
  });

  test('kung fu: die schnellste führhand', () => {
    const kf = STYLES.kungfu.moves.j!;
    for (const id of FIGHT_STYLES) if (id !== 'kungfu') expect(kf.startup, id).toBeLessThan(STYLES[id].moves.j!.startup);
  });

  test('drehtritt: wer im ausholen getroffen wird, nimmt mehr schaden', () => {
    const hit = (spinning: boolean) => {
      const m = createMatch('boxing', 'taekwondo', 1);
      const [a, b] = m.fighters;
      a.x = 600;
      b.x = 660;
      a.facing = 1;
      b.facing = -1;
      const own = spinning ? strikes(STYLES.taekwondo).find((mv) => mv.spin)! : STYLES.taekwondo.moves.downK!;
      startStrike(b, own);
      startStrike(a, a.style.moves.j!);
      a.action = { ...a.action, frame: (a.action as { startup: number }).startup } as typeof a.action;
      const h = b.health;
      resolveStrike(m, a, b);
      return h - b.health;
    };
    expect(hit(true)).toBeCloseTo(hit(false) * 1.2, 5);
  });

  test('ki-kämpfe mit neuen stilen enden alle', () => {
    for (const [i, id] of NEW.entries()) {
      const { m } = aiFight(id, FIGHT_STYLES[(i * 3) % 11], 5 + i);
      expect(m.result, id).not.toBeNull();
    }
  });

  test('balance: jeder neue stil gewinnt 15–85 % gegen alle elf (6 kämpfe je paarung)', () => {
    for (const id of NEW) {
      let won = 0;
      let played = 0;
      for (const b of FIGHT_STYLES) {
        if (b === id) continue;
        for (let s = 1; s <= 6; s++) {
          const first = s % 2 === 0;
          const { m } = first ? aiFight(id, b, s * 41 + 3) : aiFight(b, id, s * 41 + 3);
          played++;
          const w = m.result!.winner;
          if (w !== null && m.fighters[w].style.id === id) won++;
        }
      }
      const rate = won / played;
      expect(rate, id).toBeGreaterThanOrEqual(0.15);
      expect(rate, id).toBeLessThanOrEqual(0.85);
    }
  }, 120000);
});

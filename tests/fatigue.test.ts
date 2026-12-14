import { describe, expect, test } from 'vitest';
import { applyHit } from '../src/sim/damage';
import { cornerAdvice } from '../src/sim/corner';
import { armConditioning, armRecover, droop, heavy } from '../src/sim/fatigue';
import { emptyButtons } from '../src/core/input';
import { regenStamina } from '../src/sim/fighter';
import { createMatchFromDefs } from '../src/sim/match';
import { stepRoundBreak } from '../src/sim/outcome';
import { startStrike } from '../src/sim/standup';
import { STYLES } from '../src/sim/styles';
import type { MoveDef, StyleDef } from '../src/sim/types';

const boxer = (extra: Partial<StyleDef> = {}): StyleDef => ({ ...STYLES.boxing, ...extra });
const anyMove = (kind: MoveDef['kind']): MoveDef =>
  Object.values(STYLES)
    .flatMap((s) => Object.values(s.moves))
    .find((m): m is MoveDef => !!m && (m as MoveDef).kind === kind)!;

describe('schwere arme', () => {
  test('faust und ellbogen kosten armkraft, kick und knie nicht', () => {
    const m = createMatchFromDefs(boxer(), boxer(), 1);
    const f = m.fighters[0];
    const jab = STYLES.boxing.moves.j;
    const c = armConditioning(f);
    expect(c).toBeCloseTo(1.5 - STYLES.boxing.stats.speed / 100, 5);
    startStrike(f, jab);
    expect(f.arms).toBeCloseTo((3 + 0.4 * jab.damage) * c, 5);
    const elbow = anyMove('elbow');
    f.arms = 0;
    startStrike(f, elbow);
    expect(f.arms).toBeCloseTo((3 + 0.4 * elbow.damage) * c, 5);
    f.arms = 0;
    startStrike(f, anyMove('kick'));
    startStrike(f, anyMove('knee'));
    expect(f.arms).toBe(0);
  });

  test('schwer: faustschläge langsamer und schwächer, kicks nicht', () => {
    expect(heavy({ arms: 30 } as never)).toBe(0);
    expect(heavy({ arms: 100 } as never)).toBe(1);
    const m = createMatchFromDefs(boxer(), boxer(), 1);
    const [a, b] = m.fighters;
    b.arms = 100;
    const cross = STYLES.boxing.moves.k;
    startStrike(a, cross);
    startStrike(b, cross);
    const sa = a.action as { startup: number; total: number };
    const sb = b.action as { startup: number; total: number };
    expect(Math.abs(sb.startup - sa.startup * 1.3)).toBeLessThanOrEqual(1);
    expect(sb.total).toBeGreaterThan(sa.total);
    const kick = anyMove('kick');
    a.arms = 0;
    b.arms = 100;
    startStrike(a, kick);
    startStrike(b, kick);
    expect((b.action as { startup: number }).startup).toBe((a.action as { startup: number }).startup);
  });

  test('erholung im leerlauf mit kondition, pause nimmt 60 % weg', () => {
    const m = createMatchFromDefs(boxer(), boxer(), 1);
    const f = m.fighters[0];
    f.arms = 50;
    const k = 0.05 * (0.7 + STYLES.boxing.stats.cardio / 200);
    const before = f.arms;
    armRecover(f);
    expect(before - f.arms).toBeCloseTo(k, 6);
    f.arms = 50;
    f.winded = 40;
    m.phase = 'roundBreak';
    m.breakTicks = 1;
    stepRoundBreak(m);
    expect(f.arms).toBeCloseTo(20, 5);
    expect(f.winded).toBe(0);
  });
});

describe('deckung', () => {
  test('droop aus armen oder luft', () => {
    expect(droop({ arms: 40, stamina: 100 } as never)).toBe(0);
    expect(droop({ arms: 100, stamina: 100 } as never)).toBe(1);
    expect(droop({ arms: 0, stamina: 20 } as never)).toBeCloseTo(0.5, 5);
  });

  test('geblockter kopftreffer mit hängender deckung lässt mehr durch, körper nicht', () => {
    const cross = STYLES.boxing.moves.k;
    const body = STYLES.boxing.moves.downK!;
    const fresh = createMatchFromDefs(boxer(), boxer(), 1);
    const tired = createMatchFromDefs(boxer(), boxer(), 1);
    tired.fighters[1].arms = 100;
    const d0 = applyHit(fresh, 0, cross, 1, { blocked: true, counter: false });
    const d1 = applyHit(tired, 0, cross, 1, { blocked: true, counter: false });
    expect(d1).toBeCloseTo(d0 * (0.4 + 0.25) / 0.4, 5);
    expect(tired.fighters[1].daze).toBeCloseTo(fresh.fighters[1].daze * (0.3 + 0.3) / 0.3, 5);
    const b0 = applyHit(fresh, 0, body, 1, { blocked: true, counter: false });
    const b1 = applyHit(tired, 0, body, 1, { blocked: true, counter: false });
    expect(b1).toBeCloseTo(b0, 5);
  });

  test('treffer im block abfangen kostet die arme', () => {
    const m = createMatchFromDefs(boxer(), boxer(), 1);
    const cross = STYLES.boxing.moves.k;
    applyHit(m, 0, cross, 1, { blocked: true, counter: false });
    const c = armConditioning(m.fighters[1]);
    expect(m.fighters[1].arms).toBeCloseTo(0.6 * cross.damage * c, 5);
    applyHit(m, 0, cross, 1, { blocked: false, counter: false });
    expect(m.fighters[1].arms).toBeCloseTo(0.6 * cross.damage * c, 5);
  });
});

describe('luft weg', () => {
  test('sauberer körpertreffer zieht luft und stoppt die erholung', () => {
    const m = createMatchFromDefs(boxer(), boxer(), 1);
    const def = m.fighters[1];
    const body = STYLES.boxing.moves.downK!;
    applyHit(m, 0, body, 1, { blocked: false, counter: false });
    expect(def.stamina).toBeCloseTo(100 - 0.5 * body.damage, 5);
    expect(def.winded).toBe(20 + 3 * body.damage);
    const s = def.stamina;
    regenStamina(def);
    expect(def.stamina).toBe(s);
  });

  test('geblockt oder am kopf: keine luft weg', () => {
    const m = createMatchFromDefs(boxer(), boxer(), 1);
    applyHit(m, 0, STYLES.boxing.moves.downK!, 1, { blocked: true, counter: false });
    applyHit(m, 0, STYLES.boxing.moves.k, 1, { blocked: false, counter: false });
    expect(m.fighters[1].winded).toBe(0);
    expect(m.fighters[1].stamina).toBe(100);
  });

  test('„LUFT WEG!“ nur bei schaden ≥ 10 und verlust ≥ 6', () => {
    const m = createMatchFromDefs(boxer(), boxer(), 1);
    const body = { ...STYLES.boxing.moves.downK!, damage: 9 };
    applyHit(m, 0, body, 2, { blocked: false, counter: false });
    expect(m.events.some((e) => e.type === 'winded')).toBe(false);
    m.events = [];
    applyHit(m, 0, { ...body, damage: 11 }, 1, { blocked: false, counter: false }); // Verlust 5,5
    expect(m.events.some((e) => e.type === 'winded')).toBe(false);
    applyHit(m, 0, { ...body, damage: 12 }, 1, { blocked: false, counter: false });
    expect(m.events.find((e) => e.type === 'winded')?.text).toBe('LUFT WEG!');
  });

  test('außer atem: aktionen dauern länger, zählt herunter', async () => {
    const { stepMatch } = await import('../src/sim/match');
    const m = createMatchFromDefs(boxer(), boxer(), 1);
    const [a, b] = m.fighters;
    b.winded = 10;
    const jab = STYLES.boxing.moves.j;
    startStrike(a, jab);
    startStrike(b, jab);
    expect((b.action as { total: number }).total).toBeGreaterThan((a.action as { total: number }).total);
    const idle = { held: emptyButtons(), pressed: emptyButtons() };
    stepMatch(m, [idle, idle]);
    expect(b.winded).toBe(9);
  });
});

describe('ecke', () => {
  test('neue sätze zu den armen', () => {
    const m = createMatchFromDefs(boxer(), boxer(), 1);
    m.round = 1;
    m.fighters[0].arms = 70;
    expect(cornerAdvice(m, 0)).toBe('Deine Arme sind schwer – weniger schlagen, mehr bewegen.');
    m.fighters[0].arms = 0;
    m.fighters[1].arms = 70;
    expect(cornerAdvice(m, 0)).toBe('Seine Hände kommen runter – jetzt zum Kopf!');
  });
});

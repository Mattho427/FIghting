import { describe, expect, test } from 'vitest';
import { createProfile, defaultAppearance } from '../src/progress/profile';
import { createContext } from '../src/ui/context';
import { DrillScreen } from '../src/ui/drill';
import { FitnessScreen } from '../src/ui/fitness';
import { FightScreen, quickSetup } from '../src/ui/screens';
import { TouchControls, dpadCodes } from '../src/ui/touch';
import { fakeCtx } from './fakecanvas';
import { FakeKeys, Marker, MemoryStore, key, step } from './uikeys';

const NONE = { plan: false, keyboard: false };
const sorted = (s: Iterable<string>) => [...s].sort();
const at = (t: TouchControls, mode: 'action' | 'menu', id: string, extras = NONE) => {
  const c = t.layout(mode, extras).find((c) => c.id === id);
  if (!c) throw new Error(`kein ${id}`);
  return c;
};

describe('steuerkreuz', () => {
  test('acht richtungen und totzone', () => {
    expect(dpadCodes(0, 0, 100)).toEqual([]);
    expect(dpadCodes(10, -10, 100)).toEqual([]);
    expect(dpadCodes(80, 0, 100)).toEqual(['ArrowRight']);
    expect(dpadCodes(-80, 0, 100)).toEqual(['ArrowLeft']);
    expect(dpadCodes(0, -80, 100)).toEqual(['ArrowUp']);
    expect(dpadCodes(0, 80, 100)).toEqual(['ArrowDown']);
    expect(sorted(dpadCodes(60, -60, 100))).toEqual(['ArrowRight', 'ArrowUp']);
    expect(sorted(dpadCodes(-60, 60, 100))).toEqual(['ArrowDown', 'ArrowLeft']);
    expect(sorted(dpadCodes(-60, -60, 100))).toEqual(['ArrowLeft', 'ArrowUp']);
    expect(sorted(dpadCodes(60, 60, 100))).toEqual(['ArrowDown', 'ArrowRight']);
  });

  test('gleiten wechselt die richtung, verlassen hält die letzte', () => {
    const t = new TouchControls();
    const d = at(t, 'action', 'dpad');
    expect(t.down(1, d.x + 70, d.y, 'action', NONE)).toBeTruthy();
    expect(sorted(t.codes())).toEqual(['ArrowRight']);
    t.move(1, d.x - 70, d.y);
    expect(sorted(t.codes())).toEqual(['ArrowLeft']);
    t.move(1, d.x - 400, d.y - 300);
    expect(sorted(t.codes())).toEqual(['ArrowLeft']);
    t.up(1);
    expect(sorted(t.codes())).toEqual([]);
  });
});

describe('knöpfe', () => {
  test('ein finger auf LEICHT hält KeyJ bis zum loslassen', () => {
    const t = new TouchControls();
    const b = at(t, 'action', 'light');
    expect(t.down(5, b.x + 3, b.y - 2, 'action', NONE)).toBeTruthy();
    expect(sorted(t.codes())).toEqual(['KeyJ']);
    t.move(5, b.x + 10, b.y);
    expect(sorted(t.codes())).toEqual(['KeyJ']);
    t.up(5);
    expect(sorted(t.codes())).toEqual([]);
  });

  test('zwei finger: laufen und schlagen', () => {
    const t = new TouchControls();
    const d = at(t, 'action', 'dpad');
    const b = at(t, 'action', 'kick');
    t.down(1, d.x, d.y + 70, 'action', NONE);
    t.down(2, b.x, b.y, 'action', NONE);
    expect(sorted(t.codes())).toEqual(['ArrowDown', 'KeyL']);
    t.up(1);
    expect(sorted(t.codes())).toEqual(['KeyL']);
  });

  test('aktions-belegung hat alle kampfknöpfe', () => {
    const t = new TouchControls();
    const codes = Object.fromEntries(t.layout('action', NONE).map((c) => [c.id, c.code]));
    expect(codes).toMatchObject({ light: 'KeyJ', heavy: 'KeyK', kick: 'KeyL', grab: 'KeyI', block: 'Space', pause: 'Escape' });
  });

  test('tipp daneben trifft nichts', () => {
    const t = new TouchControls();
    expect(t.down(1, 640, 300, 'action', NONE)).toBeFalsy();
    expect(t.down(2, 640, 300, 'menu', NONE)).toBeFalsy();
    expect(sorted(t.codes())).toEqual([]);
  });

  test('menü: ok, zurück, ton; plan und tastatur nur wenn gebraucht', () => {
    const t = new TouchControls();
    const ids = (extras = NONE) => t.layout('menu', extras).map((c) => c.id);
    expect(ids()).toEqual(expect.arrayContaining(['dpad', 'ok', 'back', 'sound']));
    expect(ids()).not.toContain('plan');
    expect(ids()).not.toContain('keyboard');
    expect(ids({ plan: true, keyboard: false })).toContain('plan');
    expect(ids({ plan: false, keyboard: true })).toContain('keyboard');
    const codes = Object.fromEntries(t.layout('menu', { plan: true, keyboard: true }).map((c) => [c.id, c.code]));
    expect(codes).toMatchObject({ ok: 'Enter', back: 'Escape', plan: 'Tab', sound: 'KeyM', keyboard: '' });
  });

  test('der tastatur-knopf schickt keine taste', () => {
    const t = new TouchControls();
    const kb = at(t, 'menu', 'keyboard', { plan: false, keyboard: true });
    expect(t.down(1, kb.x, kb.y, 'menu', { plan: false, keyboard: true })).toMatchObject({ id: 'keyboard' });
    expect(sorted(t.codes())).toEqual([]);
  });

  test('zeichnen ohne fehler, gedrückte knöpfe anders', () => {
    const t = new TouchControls();
    for (const mode of ['action', 'menu'] as const) {
      const c = fakeCtx();
      t.draw(c.ctx, mode, { plan: true, keyboard: true });
      expect(c.texts.length).toBeGreaterThan(2);
    }
    const c = fakeCtx();
    t.draw(c.ctx, 'action', NONE);
    expect(c.texts).toEqual(expect.arrayContaining(['LEICHT', 'SCHWER', 'KICK', 'GREIFEN', 'BLOCK']));
  });
});

describe('welche belegung', () => {
  test('kampf: aktion, in der pause menü', () => {
    const k = new FakeKeys();
    const s = new FightScreen({ ...quickSetup('boxing', 'judo', 4), mode: 'quick' });
    step(s, k, 112);
    expect(s.controls).toBe('action');
    key(s, k, 'Escape');
    expect(s.controls).toBe('menu');
  });

  test('übung läuft: aktion', () => {
    const p = createProfile('Kim', 'boxing', defaultAppearance('boxing'), 'k1');
    const ctx = createContext(new MemoryStore([p, null, null]), [p, null, null]);
    ctx.active = 0;
    const d = new DrillScreen(ctx, 'boxing', 'evade', () => new Marker('gym'), 7);
    expect(d.controls).toBe('action');
  });

  test('fitness: menü, im spiel aktion', () => {
    const p = createProfile('Kim', 'boxing', defaultAppearance('boxing'), 'k1');
    const ctx = createContext(new MemoryStore([p, null, null]), [p, null, null]);
    ctx.active = 0;
    const k = new FakeKeys();
    const f = new FitnessScreen(ctx, () => new Marker('hub'));
    expect(f.controls).toBe('menu');
    key(f, k, 'Enter');
    expect(f.mode).not.toBe('menu');
    expect(f.controls).toBe('action');
  });
});

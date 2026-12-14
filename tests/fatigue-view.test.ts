import { describe, expect, test } from 'vitest';
import { breathe, breathRate } from '../src/render/motion/body';
import { STANCES } from '../src/render/poses';
import { Animator } from '../src/render/animator';
import { createMatch } from '../src/sim/match';
import { FightScreen, quickSetup } from '../src/ui/screens';

const base = STANCES.boxing;

describe('erschöpfung im bild', () => {
  test('schwere arme: die fäuste sinken auch bei voller ausdauer', () => {
    const fresh = breathe(base, 0, 100, true, 0);
    const heavy = breathe(base, 0, 100, true, 1);
    expect(heavy.a.uArmN - fresh.a.uArmN).toBeGreaterThanOrEqual(15);
    expect(heavy.a.fArmF - fresh.a.fArmF).toBeGreaterThanOrEqual(10);
    // im block hält er die hände oben
    const block = breathe(base, 0, 100, false, 1);
    expect(block.a.uArmN).toBeCloseTo(base.a.uArmN, 5);
  });

  test('luft weg: der atem geht schnell, auch bei voller ausdauer', () => {
    const period = (s: number, w: boolean) => (Math.PI * 2) / breathRate(s, w);
    expect(period(100, true)).toBeLessThanOrEqual(50);
    expect(period(100, false)).toBeGreaterThan(170);
  });

  test('luft weg: der mund geht auf, auch bei voller ausdauer', () => {
    const m = createMatch('muaythai', 'boxing', 1);
    const a = new Animator();
    m.fighters[0].winded = 30;
    let figs = a.update(m);
    for (let i = 0; i < 3; i++) figs = a.update(m);
    expect(figs.find((f) => f.side === 0)!.state!.tired).toBeGreaterThanOrEqual(0.9);
    expect(figs.find((f) => f.side === 1)!.state!.tired).toBe(0);
  });
});

describe('erschöpfung: einblendung', () => {
  test('luft weg: orange über dem getroffenen, über der trefferzeile', () => {
    const s = new FightScreen({ ...quickSetup('muaythai', 'boxing', 4), mode: 'quick' });
    const popups = () => (s as unknown as { popups: { text: string; x: number; y: number; color: string }[] }).popups;
    const def = s.match.fighters[1];
    s.handleEvents([{ type: 'hit', side: 0, strength: 2, text: 'KONTER!' }]);
    s.handleEvents([{ type: 'winded', side: 0, x: def.x, text: 'LUFT WEG!' }]);
    const w = popups().find((p) => p.text === 'LUFT WEG!');
    const hit = popups().find((p) => p.text === 'KONTER!');
    expect(w).toBeDefined();
    expect(w!.x).toBe(def.x);
    expect(w!.color).toBe('#ffb74d');
    expect(w!.y).toBeLessThan(hit!.y);
  });
});

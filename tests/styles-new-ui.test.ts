import { describe, expect, test } from 'vitest';
import { Animator, type RenderFigure } from '../src/render/animator';
import { createMatch } from '../src/sim/match';
import { FIGHT_STYLES, STYLES } from '../src/sim/styles';
import { createContext } from '../src/ui/context';
import { FightScreen, SelectScreen, type Screen } from '../src/ui/screens';
import { UndergroundScreen } from '../src/ui/underground';
import { createProfile, defaultAppearance } from '../src/progress/profile';
import { fakeCtx } from './fakecanvas';
import { FakeKeys, Marker, MemoryStore, key } from './uikeys';

const fig = (figs: RenderFigure[], side: 0 | 1) => figs.find((f) => f.side === side)!;

/** Spieler 0 macht den Drehtritt (l) und wir sammeln die gezeigte Drehung bis zum Treffer. */
function spinTurns(phase: 'distance' | 'clinch'): number[] {
  const m = createMatch('taekwondo', 'boxing', 1);
  m.phase = phase;
  const f = m.fighters[0];
  const mv = f.style.moves.l!;
  expect(mv.spin).toBe(true);
  const anim = new Animator();
  anim.update(m);
  f.action = { kind: 'strike', move: mv, frame: 0, startup: mv.startup, total: mv.startup + mv.active + mv.recovery, connected: false };
  const turns: number[] = [];
  for (let i = 0; i <= mv.startup; i++) {
    f.action.frame = i;
    turns.push(fig(anim.update(m), 0).turn);
  }
  return turns;
}

describe('neue stile im bild', () => {
  test('drehtritt: die figur dreht sich einmal ganz herum und steht beim treffer wieder richtig', () => {
    const turns = spinTurns('distance');
    expect(Math.min(...turns)).toBeLessThan(-0.8);
    expect(turns[turns.length - 1]).toBeCloseTo(1, 5);
  });

  test('drehtritt im clinch dreht nicht', () => {
    for (const t of spinTurns('clinch')) expect(t).toBe(1);
  });
});

describe('auswahl mit elf stilen', () => {
  const texts = (s: Screen) => {
    const f = fakeCtx();
    s.draw(f.ctx);
    return f.texts;
  };

  test('standard: alle elf stile, boxen gegen boxen', () => {
    const k = new FakeKeys();
    let s: Screen = new SelectScreen(undefined, () => new Marker('title'));
    expect((s as SelectScreen).cards().length).toBe(7);
    s = key(s, k, 'Enter');
    s = key(s, k, 'Enter');
    const f = s as FightScreen;
    expect(f.match.fighters[0].style.id).toBe('boxing');
    expect(f.match.fighters[1].style.id).toBe('boxing');
  });

  test('pfeile blättern, die gewählte karte ist immer zu sehen', () => {
    const k = new FakeKeys();
    let s: Screen = new SelectScreen(undefined, () => new Marker('title'));
    expect(texts(s)).not.toContain('KUNG FU');
    for (let i = 0; i < FIGHT_STYLES.length - 1; i++) {
      s = key(s, k, 'ArrowRight');
      const sel = FIGHT_STYLES[i + 1];
      expect((s as SelectScreen).cards().map((c) => c.id)).toContain(sel);
      expect(texts(s)).toContain(STYLES[sel]!.name.toUpperCase());
    }
    s = key(s, k, 'Enter');
    s = key(s, k, 'ArrowLeft');
    s = key(s, k, 'Enter');
    const f = s as FightScreen;
    expect(f.match.fighters[0].style.id).toBe('kungfu');
    expect(f.match.fighters[1].style.id).toBe('sambo');
  });

  test('klick trifft die karte, die dort zu sehen ist', () => {
    const k = new FakeKeys();
    let s: Screen = new SelectScreen(undefined, () => new Marker('title'));
    for (let i = 0; i < 9; i++) s = key(s, k, 'ArrowRight');
    const sel = s as SelectScreen;
    const card = sel.cards().find((c) => c.id === 'capoeira')!;
    const cx = card.rect.x + card.rect.w / 2;
    const cy = card.rect.y + card.rect.h / 2;
    expect(sel.click(cx, cy)).toBeNull();
    const next = sel.click(cx, cy);
    expect(next).toBeNull();
    const k2 = sel.cards().find((c) => c.id === 'judo')!;
    sel.click(k2.rect.x + 5, k2.rect.y + 5);
    const fight = sel.click(k2.rect.x + 5, k2.rect.y + 5) as FightScreen;
    expect(fight.match.fighters[0].style.id).toBe('capoeira');
    expect(fight.match.fighters[1].style.id).toBe('judo');
  });
});

describe('underground', () => {
  test('bietet die neuen stile als gegner', () => {
    const p = createProfile('Kim', 'boxing', defaultAppearance('boxing'), 'k1');
    const ctx = createContext(new MemoryStore([p, null, null]), [p, null, null]);
    ctx.active = 0;
    const k = new FakeKeys();
    let s: Screen = new UndergroundScreen(ctx, () => new Marker('hub'));
    const seen = new Set<string>();
    for (let i = 0; i < FIGHT_STYLES.length; i++) {
      seen.add((s as UndergroundScreen).opponent);
      s = key(s, k, 'ArrowRight');
    }
    expect([...seen].sort()).toEqual([...FIGHT_STYLES].sort());
    s = key(s, k, 'ArrowLeft');
    s = key(s, k, 'Enter');
    expect((s as FightScreen).match.fighters[1].style.id).toBe('kungfu');
  });
});

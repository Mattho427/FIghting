import { describe, expect, test } from 'vitest';
import { FIGHT_STYLES } from '../src/sim/styles';
import { FightScreen, SelectScreen, quickSetup, type FightSetup, type Screen } from '../src/ui/screens';
import { fakeCtx } from './fakecanvas';
import { FakeKeys, Marker, key, step } from './uikeys';

const INTRO = 111;

function versus(extra: Partial<FightSetup> = {}): FightScreen {
  return new FightScreen({ ...quickSetup('boxing', 'boxing', 1), mode: 'versus', versus: true, names: ['SPIELER 1', 'SPIELER 2'], ...extra });
}

/** Tickt, solange der Bildschirm noch derselbe ist (höchstens n Mal). */
function until(s: Screen, k: FakeKeys, name: string, n = 900): Screen {
  let cur = s;
  for (let i = 0; i < n && cur.name === name; i++) cur = step(cur, k);
  return cur;
}

describe('zwei spieler: tasten', () => {
  test('jede taste gehört genau einem spieler', () => {
    const k = new FakeKeys();
    const both = (code: string) => {
      k.hold(code);
      const r = k.input.sampleVersus();
      k.release(code);
      k.input.sampleVersus();
      return r;
    };
    const cases: [string, 0 | 1, keyof ReturnType<typeof both>[0]['held']][] = [
      ['KeyF', 0, 'light'], ['KeyG', 0, 'heavy'], ['KeyH', 0, 'kick'], ['KeyE', 0, 'grab'], ['Space', 0, 'block'],
      ['KeyA', 0, 'left'], ['KeyD', 0, 'right'], ['KeyW', 0, 'up'], ['KeyS', 0, 'down'],
      ['KeyJ', 1, 'light'], ['KeyK', 1, 'heavy'], ['KeyL', 1, 'kick'], ['KeyI', 1, 'grab'], ['ShiftRight', 1, 'block'],
      ['Numpad1', 1, 'light'], ['Numpad2', 1, 'heavy'], ['Numpad3', 1, 'kick'], ['Numpad5', 1, 'grab'], ['Numpad0', 1, 'block'],
      ['ArrowLeft', 1, 'left'], ['ArrowRight', 1, 'right'], ['ArrowUp', 1, 'up'], ['ArrowDown', 1, 'down'],
    ];
    for (const [code, who, b] of cases) {
      const r = both(code);
      expect(r[who].held[b], code).toBe(true);
      expect(Object.values(r[1 - who].held).some(Boolean), code).toBe(false);
    }
  });

  test('kurz getippt zwischen zwei ticks zählt', () => {
    const k = new FakeKeys();
    k.input.sampleVersus();
    k.press('KeyG');
    k.press('Numpad3');
    const [a, b] = k.input.sampleVersus();
    expect(a.pressed.heavy).toBe(true);
    expect(b.pressed.kick).toBe(true);
  });
});

describe('zwei spieler: kampf', () => {
  test('ohne ki: spieler 2 steht still, bis jemand drückt; pfeile bewegen nur ihn', () => {
    const k = new FakeKeys();
    let s: Screen = versus();
    s = step(s, k, INTRO);
    const f = (s as FightScreen).match.fighters;
    const x0 = f[0].x;
    const x1 = f[1].x;
    s = step(s, k, 60);
    expect(f[1].x).toBe(x1);
    k.hold('ArrowLeft');
    s = step(s, k, 30);
    k.release('ArrowLeft');
    expect(f[1].x).toBeLessThan(x1 - 10);
    expect(f[0].x).toBe(x0);
    k.hold('KeyD');
    s = step(s, k, 20);
    k.release('KeyD');
    expect(f[0].x).toBeGreaterThan(x0 + 5);
  });

  test('ergebnis nennt den sieger, revanche geht', () => {
    const k = new FakeKeys();
    let s: Screen = versus({ onEnd: () => new Marker('back') });
    s = step(s, k, INTRO);
    (s as FightScreen).match.fighters[0].health = 0;
    s = until(s, k, 'fight');
    expect(s.name).toBe('result');
    s = step(s, k, 40);
    const fake = fakeCtx();
    s.draw(fake.ctx);
    expect(fake.texts).toContain('SPIELER 2 GEWINNT');
    s = key(s, k, 'KeyR');
    expect(s.name).toBe('fight');
    expect((s as FightScreen).setup.versus).toBe(true);
  });
});

describe('kampf-haken', () => {
  test('p1Health setzt das leben, observe sieht jeden simulations-tick', () => {
    const k = new FakeKeys();
    let ticks = 0;
    let s: Screen = new FightScreen({ ...quickSetup('boxing', 'judo', 2), p1Health: 50, observe: () => ticks++ });
    expect((s as FightScreen).match.fighters[0].health).toBe(50);
    s = step(s, k, INTRO + 20);
    expect(ticks).toBe((s as FightScreen).match.tick);
  });

  test('im turnier und im überleben gibt es keine revanche', () => {
    for (const mode of ['tournament', 'survival'] as const) {
      const k = new FakeKeys();
      let s: Screen = new FightScreen({ ...quickSetup('boxing', 'judo', 2), mode, onEnd: () => new Marker('next') });
      s = step(s, k, INTRO);
      (s as FightScreen).match.fighters[1].health = 0;
      s = until(s, k, 'fight');
      s = step(s, k, 40);
      const fake = fakeCtx();
      s.draw(fake.ctx);
      expect(fake.texts.join(' ')).not.toContain('Revanche');
      s = key(s, k, 'KeyR');
      expect(s.name).toBe('result');
      s = key(s, k, 'Enter');
      expect(s.name).toBe('next');
    }
  });
});

describe('auswahl mit eigenem start', () => {
  test('zwei stufen mit eigenen titeln, start bekommt beide stile und den ort', () => {
    const k = new FakeKeys();
    let got: unknown[] = [];
    let s: Screen = new SelectScreen(FIGHT_STYLES, () => new Marker('title'), 'ring', {
      titles: ['SPIELER 1: WÄHLE DEINEN STIL', 'SPIELER 2: WÄHLE DEINEN STIL'],
      start: (a, b, v) => { got = [a, b, v]; return new Marker('go'); },
    });
    const fake = fakeCtx();
    s.draw(fake.ctx);
    expect(fake.texts).toContain('SPIELER 1: WÄHLE DEINEN STIL');
    s = key(s, k, 'Enter');
    s = key(s, k, 'ArrowRight');
    s = key(s, k, 'ArrowDown');
    s = key(s, k, 'Enter');
    expect(s.name).toBe('go');
    expect(got).toEqual(['boxing', 'kickboxing', 'warehouse']);
  });

  test('eine stufe: enter startet sofort', () => {
    const k = new FakeKeys();
    let got: unknown[] = [];
    let s: Screen = new SelectScreen(FIGHT_STYLES, () => new Marker('title'), 'ring', {
      single: true,
      start: (a, b, v) => { got = [a, b, v]; return new Marker('go'); },
    });
    s = key(s, k, 'ArrowLeft');
    s = key(s, k, 'Enter');
    expect(got).toEqual(['kungfu', null, 'ring']);
  });
});

import { describe, expect, test } from 'vitest';
import { createMatch } from '../src/sim/match';
import type { Match, MatchEvent, Side } from '../src/sim/types';
import { BODY, BORED, CUT, DOWN, Hall, IDLE_REPEAT, IDLE_TICKS, MAX_SHOUTS, ROAR, ROAR_COOLDOWN, SLAM } from '../src/ui/hall';

function setup(fill = 1, seed = 5): { m: Match; h: Hall } {
  const m = createMatch('boxing', 'kickboxing', 1);
  m.phase = 'distance';
  return { m, h: new Hall(seed, fill) };
}

/** Einen Tick weiter mit diesen Ereignissen; liefert die Töne. */
function tick(m: Match, h: Hall, events: MatchEvent[] = []) {
  m.tick++;
  m.events = events;
  return h.step(m).map((c) => c.kind);
}

const hit = (side: Side): MatchEvent => ({ type: 'hit', side, x: 640, strength: 6 });
const texts = (h: Hall) => h.shouts.map((s) => s.text);

describe('die halle', () => {
  test('leerlauf: nach 5 s ein pfiff und ein ruf, dann alle 4 s wieder', () => {
    const { m, h } = setup();
    const sounds: string[] = [];
    for (let i = 0; i < IDLE_TICKS; i++) sounds.push(...tick(m, h));
    expect(sounds.filter((s) => s === 'whistle')).toHaveLength(1);
    expect(texts(h).some((t) => BORED.includes(t))).toBe(true);
    for (let i = 0; i < IDLE_REPEAT - 1; i++) sounds.push(...tick(m, h));
    expect(sounds.filter((s) => s === 'whistle')).toHaveLength(1);
    sounds.push(...tick(m, h));
    expect(sounds.filter((s) => s === 'whistle')).toHaveLength(2);
  });

  test('ein geworfener schlag setzt den leerlauf zurück', () => {
    const { m, h } = setup();
    const sounds: string[] = [];
    for (let i = 0; i < IDLE_TICKS - 10; i++) sounds.push(...tick(m, h));
    m.rounds[0].tally[0].thrown++;
    for (let i = 0; i < IDLE_TICKS - 5; i++) sounds.push(...tick(m, h));
    expect(sounds).not.toContain('whistle');
  });

  test('in der rundenpause pfeift niemand', () => {
    const { m, h } = setup();
    m.phase = 'roundBreak';
    const sounds: string[] = [];
    for (let i = 0; i < IDLE_TICKS * 2; i++) sounds.push(...tick(m, h));
    expect(sounds).not.toContain('whistle');
  });

  test('schlagabtausch: die halle brüllt, dann eine weile nicht', () => {
    const { m, h } = setup();
    const sounds: string[] = [];
    for (const s of [0, 1, 0, 1, 0] as Side[]) {
      sounds.push(...tick(m, h, [hit(s)]));
      for (let i = 0; i < 10; i++) sounds.push(...tick(m, h));
    }
    expect(sounds.filter((s) => s === 'roar')).toHaveLength(1);
    expect(texts(h).some((t) => ROAR.includes(t))).toBe(true);
    // gleich noch ein abtausch: noch zu früh
    for (const s of [0, 1, 0, 1, 0] as Side[]) sounds.push(...tick(m, h, [hit(s)]));
    expect(sounds.filter((s) => s === 'roar')).toHaveLength(1);
    for (let i = 0; i < ROAR_COOLDOWN; i++) tick(m, h);
    for (const s of [0, 1, 0, 1, 0] as Side[]) sounds.push(...tick(m, h, [hit(s)]));
    expect(sounds.filter((s) => s === 'roar')).toHaveLength(2);
  });

  test('trifft nur einer, brüllt niemand', () => {
    const { m, h } = setup();
    const sounds: string[] = [];
    for (let i = 0; i < 6; i++) sounds.push(...tick(m, h, [hit(0)]));
    expect(sounds).not.toContain('roar');
  });

  test('rufe zu ereignissen', () => {
    const cases: [MatchEvent, string[]][] = [
      [{ type: 'knockdown', side: 0, x: 600 }, DOWN],
      [{ type: 'takedown', side: 0, x: 600 }, SLAM],
      [{ type: 'throw', side: 1, x: 600 }, SLAM],
      [{ type: 'cut', side: 0, x: 600 }, CUT],
      [{ type: 'winded', side: 0, x: 600 }, BODY],
      [{ type: 'liverShot', side: 1, x: 600 }, BODY],
    ];
    for (const [e, list] of cases) {
      const { m, h } = setup();
      tick(m, h, [e]);
      expect(texts(h).some((t) => list.includes(t))).toBe(true);
    }
  });

  test('höchstens drei rufe, sie verblassen und verschwinden', () => {
    const { m, h } = setup();
    for (let i = 0; i < 6; i++) tick(m, h, [{ type: 'cut', side: 0, x: 600 }]);
    expect(h.shouts.length).toBe(MAX_SHOUTS);
    const life = h.shouts[0].life;
    tick(m, h);
    expect(h.shouts[0].life).toBeLessThan(life);
    for (let i = 0; i < 200; i++) tick(m, h, []);
    m.phase = 'roundBreak';
    for (let i = 0; i < 200; i++) tick(m, h);
    expect(h.shouts.length).toBe(0);
  });

  test('rufe stehen über dem publikum, nicht über der uhr', () => {
    const { m, h } = setup();
    for (let i = 0; i < 40; i++) tick(m, h, [{ type: 'cut', side: 0, x: 600 }]);
    for (const s of h.shouts) {
      expect(s.y).toBeGreaterThanOrEqual(250);
      expect(s.y).toBeLessThanOrEqual(330);
      expect(s.x < 520 || s.x > 760).toBe(true);
    }
  });

  test('leere halle: kein ruf, kein ton', () => {
    const { m, h } = setup(0);
    const sounds: string[] = [];
    for (let i = 0; i < IDLE_TICKS + 10; i++) sounds.push(...tick(m, h));
    for (const s of [0, 1, 0, 1, 0] as Side[]) sounds.push(...tick(m, h, [hit(s), { type: 'knockdown', side: 0, x: 600 }]));
    expect(sounds).toEqual([]);
    expect(h.shouts).toEqual([]);
  });

  test('gleicher seed: gleiche rufe', () => {
    const run = () => {
      const { m, h } = setup(1, 9);
      const out: string[] = [];
      for (let i = 0; i < 1500; i++) {
        tick(m, h, i % 50 === 0 ? [{ type: 'cut', side: 0, x: 600 }] : []);
        out.push(...texts(h));
      }
      return out.join(',');
    };
    expect(run()).toBe(run());
  });

  test('nach dem kampfende pfeift und ruft niemand mehr', () => {
    const { m, h } = setup();
    for (let i = 0; i < IDLE_TICKS - 20; i++) tick(m, h);
    m.result = { winner: 0, method: 'Entscheidung', round: 3, timeTicks: 0, detail: '' };
    const sounds: string[] = [];
    for (let i = 0; i < 200; i++) sounds.push(...tick(m, h, i === 0 ? [{ type: 'cut', side: 0, x: 600 }] : []));
    expect(sounds).toEqual([]);
    expect(h.shouts).toEqual([]);
  });
});

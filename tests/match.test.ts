import { createMatch, createMatchFromDefs } from '../src/sim/match';
import { scaleStyle } from '../src/sim/scale';
import { STYLES } from '../src/sim/styles';
import { enterGround } from '../src/sim/ground';
import { BREAK_TICKS, START_X } from '../src/sim/constants';
import { IDLE, intent, place, run, seedWhere, tap } from './helpers';

describe('kampfablauf', () => {
  test('gesundheit 0 ist ko', () => {
    const m = createMatch('boxing', 'bjj', 1);
    place(m, 500, 580);
    m.fighters[1].health = 3;
    run(m, 30, tap({ heavy: true }));
    expect(m.result?.method).toBe('KO');
    expect(m.result?.winner).toBe(0);
    expect(m.phase).toBe('over');
  });

  test('voll benommen geht man zu boden und steht wieder auf', () => {
    const m = createMatch('boxing', 'bjj', 1);
    place(m, 500, 580);
    m.fighters[1].daze = 99;
    const ev = run(m, 30, tap({ heavy: true }));
    expect(ev.some((e) => e.type === 'knockdown')).toBe(true);
    expect(m.phase).toBe('knockdown');
    expect(m.fighters[1].knockdowns).toBe(1);
    const later = run(m, 160);
    expect(later.some((e) => e.type === 'getUp')).toBe(true);
    expect(m.phase).toBe('distance');
    expect(m.fighters[1].daze).toBeLessThan(100);
  });

  test('dritter niederschlag ist tko', () => {
    const m = createMatch('boxing', 'bjj', 1);
    place(m, 500, 580);
    m.fighters[1].knockdowns = 2;
    m.fighters[1].daze = 99;
    run(m, 30, tap({ heavy: true }));
    expect(m.result?.method).toBe('TKO');
    expect(m.result?.winner).toBe(0);
  });

  test('nachsetzen nach niederschlag führt zu side control', () => {
    const m = createMatch('boxing', 'bjj', 1);
    place(m, 500, 580);
    m.fighters[1].daze = 99;
    run(m, 30, tap({ heavy: true }));
    expect(m.phase).toBe('knockdown');
    const ev = run(m, 5, tap({ grab: true }));
    expect(ev.some((e) => e.type === 'followDown')).toBe(true);
    expect(m.phase).toBe('ground');
    expect(m.ground?.position).toBe('sideControl');
    expect(m.ground?.top).toBe(0);
  });

  test('voll benommen am boden ist tko', () => {
    const m = createMatch('boxing', 'bjj', 1);
    m.fighters[0].x = m.fighters[1].x = 640;
    enterGround(m, 0, 'mount', 1);
    run(m, 25);
    m.fighters[1].daze = 99;
    run(m, 40, tap({ heavy: true }));
    expect(m.result?.method).toBe('TKO');
  });

  test('runde endet nach 7200 ticks und neue runde startet im stand', () => {
    const m = createMatch('boxing', 'bjj', 1);
    place(m, 300, 900);
    const ev = run(m, 7200);
    expect(ev.some((e) => e.type === 'roundEnd')).toBe(true);
    expect(m.phase).toBe('roundBreak');
    run(m, BREAK_TICKS + 1);
    expect(m.round).toBe(2);
    expect(m.phase).toBe('distance');
    expect(m.fighters[0].x).toBe(START_X[0]);
    expect(m.fighters[1].x).toBe(START_X[1]);
  });

  test('rundenende während submission beendet sie sauber', () => {
    const m = createMatch('bjj', 'boxing', 1, { roundTicks: 200 });
    m.fighters[0].x = m.fighters[1].x = 640;
    enterGround(m, 0, 'mount', 1);
    run(m, 25);
    m.rng.seed = seedWhere(true);
    run(m, 45, tap({ kick: true }));
    expect(m.phase).toBe('submission');
    run(m, 200 - m.roundTicks);
    expect(m.phase).toBe('roundBreak');
    expect(m.submission).toBeNull();
    expect(m.ground).toBeNull();
    run(m, BREAK_TICKS + 20);
    expect(m.phase).toBe('distance');
    expect(m.round).toBe(2);
  });

  test('entscheidung nach punkten', () => {
    const m = createMatch('boxing', 'bjj', 1, { roundTicks: 300, breakTicks: 5 });
    // Boxer geht in Reichweite und jabbt
    const boxer = (t: number) =>
      m.fighters[1].x - m.fighters[0].x > 90 ? intent({ right: true }) : t % 80 === 0 ? intent({}, { light: true }) : IDLE;
    run(m, 3 * 310, boxer);
    expect(m.result?.method).toBe('Entscheidung');
    expect(m.result?.winner).toBe(0);
  });

  test('gleichstand ist unentschieden', () => {
    const m = createMatch('boxing', 'bjj', 1, { roundTicks: 60, breakTicks: 5 });
    run(m, 3 * 70);
    expect(m.result?.method).toBe('Unentschieden');
    expect(m.result?.winner).toBeNull();
  });

  test('nach kampfende passiert nichts mehr', () => {
    const m = createMatch('boxing', 'bjj', 1, { roundTicks: 60, breakTicks: 5 });
    run(m, 3 * 70);
    const tick = m.tick;
    run(m, 10, IDLE);
    expect(m.tick).toBe(tick);
  });

  test('damageScale 0.5 halbiert den schaden', () => {
    const loss = (scale: number) => {
      const m = createMatch('boxing', 'bjj', 1, { damageScale: scale });
      place(m, 500, 580);
      run(m, 30, tap({ light: true }));
      return 100 - m.fighters[1].health;
    };
    expect(loss(1)).toBeGreaterThan(0);
    expect(loss(0.5)).toBeCloseTo(loss(1) / 2, 2);
  });

  test('createMatchFromDefs nimmt fertige stildaten, scaleStyle senkt werte', () => {
    const weak = scaleStyle(STYLES.boxing, 0.55);
    expect(weak.stats.power).toBe(47);
    expect(STYLES.boxing.stats.power).toBe(85);
    const m = createMatchFromDefs(weak, STYLES.bjj, 3);
    run(m, 600, intent({ right: true }), IDLE);
    expect(m.fighters[0].style.stats.power).toBe(47);
    expect(m.tick).toBe(600);
  });
});

describe('farben im spiegelkampf', () => {
  it('gleicher stil, gleiches outfit: spieler 2 bekommt ersatzfarben', () => {
    const m = createMatchFromDefs(STYLES.boxing, STYLES.boxing, 1);
    expect(m.fighters[1].colors).toEqual(STYLES.boxing.altColors);
  });

  it('gleicher stil, eigenes outfit: beide behalten ihre farben', () => {
    const b = { ...STYLES.boxing, outfit: { ...STYLES.boxing.outfit, topColor: '#8e244d' } };
    const m = createMatchFromDefs(STYLES.boxing, b, 1);
    expect(m.fighters[1].colors.topColor).toBe('#8e244d');
  });
});

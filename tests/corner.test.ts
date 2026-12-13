import { AiController } from '../src/ai/ai';
import { NO_INTENT } from '../src/core/input';
import { BREAK_TICKS } from '../src/sim/constants';
import { behindOnCards, cornerAdvice, cornerWork } from '../src/sim/corner';
import { applyHit } from '../src/sim/damage';
import { createMatch, stepMatch } from '../src/sim/match';
import { checkFinish, endRound } from '../src/sim/outcome';
import type { Match, MoveDef } from '../src/sim/types';
import { seedWhere } from './helpers';

const hard = (m: Match): MoveDef => m.fighters[0].style.moves.k!;

describe('cuts', () => {
  test('cut: harter kopftreffer mit schwellung öffnet cut, ohne schwellung nie', () => {
    const fresh = createMatch('boxing', 'boxing', 1);
    fresh.rng.seed = seedWhere(true);
    applyHit(fresh, 0, hard(fresh), 1, { blocked: false, counter: false });
    expect(fresh.fighters[1].cut).toBe(0);

    const swollen = createMatch('boxing', 'boxing', 1);
    swollen.fighters[1].swell = 90;
    swollen.rng.seed = seedWhere(true);
    applyHit(swollen, 0, hard(swollen), 1, { blocked: false, counter: false });
    expect(swollen.fighters[1].cut).toBe(20);
    expect(swollen.events.some((e) => e.type === 'cut' && e.text === 'CUT!')).toBe(true);

    // geblockt öffnet nie
    const blocked = createMatch('boxing', 'boxing', 1);
    blocked.fighters[1].swell = 90;
    blocked.rng.seed = seedWhere(true);
    applyHit(blocked, 0, hard(blocked), 1, { blocked: true, counter: false });
    expect(blocked.fighters[1].cut).toBe(0);
  });

  test('cut: sparring hat keine cuts', () => {
    const m = createMatch('boxing', 'boxing', 1, { damageScale: 0.5 });
    m.fighters[1].swell = 90;
    m.rng.seed = seedWhere(true);
    applyHit(m, 0, hard(m), 1, { blocked: false, counter: false });
    expect(m.fighters[1].cut).toBe(0);
  });

  test('cut: offener cut wächst bis 100 und der arzt bricht ab', () => {
    const m = createMatch('boxing', 'boxing', 1);
    m.fighters[1].cut = 95;
    applyHit(m, 0, hard(m), 1, { blocked: false, counter: false });
    expect(m.fighters[1].cut).toBe(100);
    checkFinish(m);
    expect(m.result).toMatchObject({ winner: 0, method: 'TKO', detail: 'Ringarzt bricht ab (Cut)' });
    expect(m.events.some((e) => e.type === 'doctor' && e.text === 'RINGARZT!')).toBe(true);
  });
});

describe('ecke', () => {
  test('ecke: cutman und eis in der pause', () => {
    const m = createMatch('boxing', 'boxing', 1);
    m.fighters[0].cut = 50;
    m.fighters[0].swell = 40;
    m.fighters[1].swell = 5;
    expect(cornerWork(m)).toBeNull();
    expect(m.fighters[0].cut).toBe(30);
    expect(m.fighters[0].swell).toBe(30);
    expect(m.fighters[1].swell).toBe(0);
    expect(BREAK_TICKS).toBe(240);
  });

  test('ecke: arzt in der pause kann abbrechen, ergebnis in der richtigen runde', () => {
    const m = createMatch('boxing', 'boxing', 1);
    m.fighters[1].cut = 100;
    m.rng.seed = seedWhere(true);
    m.roundTicks = m.config.roundTicks;
    // nach dem Cutman 80: Abbruch mit (80 − 60)/40 = 50 %, der Zufall liegt hier knapp über 0
    let stopped = false;
    for (let s = 1; s < 40 && !stopped; s++) {
      const t = createMatch('boxing', 'boxing', s);
      t.fighters[1].cut = 100;
      t.roundTicks = t.config.roundTicks;
      endRound(t);
      if (t.result) {
        stopped = true;
        expect(t.result).toMatchObject({ winner: 0, method: 'TKO', detail: 'Ringarzt bricht ab (Cut)', round: 1 });
        expect(t.phase).toBe('over');
        expect(t.events.some((e) => e.type === 'doctor')).toBe(true);
      }
    }
    expect(stopped).toBe(true);
    endRound(m);
    expect(m.events.some((e) => e.type === 'doctor')).toBe(true);
  });

  test('rat: cut vor bein vor leber vor lowkicks', () => {
    const m = createMatch('kickboxing', 'kickboxing', 1);
    const [me, opp] = m.fighters;
    opp.leg = 60;
    expect(cornerAdvice(m, 0)).toMatch(/Lowkick/);
    opp.body = 60;
    expect(cornerAdvice(m, 0)).toMatch(/Leber/);
    me.leg = 60;
    expect(cornerAdvice(m, 0)).toMatch(/Bein/);
    me.cut = 50;
    expect(cornerAdvice(m, 0)).toMatch(/Cut/);
  });

  test('rat: nennt den häufigsten treffer des gegners', () => {
    const m = createMatch('boxing', 'kickboxing', 1);
    m.rounds[0].landed[1] = { jab: 2, lowKick: 6 };
    const name = Object.values(m.fighters[1].style.moves).find((mv) => mv?.id === 'lowKick')!.name;
    expect(cornerAdvice(m, 0)).toContain(name);
  });

  test('rat: vor der letzten runde zählt der zwischenstand', () => {
    const m = createMatch('boxing', 'boxing', 1);
    m.round = 2;
    m.cards = [[[10, 9], [9, 10]], [[9, 10], [9, 10]], [[10, 9], [10, 9]]];
    expect(behindOnCards(m, 0)).toBe(true);
    expect(behindOnCards(m, 1)).toBe(false);
    expect(cornerAdvice(m, 0)).toMatch(/brauchst/);
    expect(cornerAdvice(m, 1)).toMatch(/Risiko/);
  });
});

describe('ki und zettel', () => {
  test('ki: liegt hinten und drückt in der letzten runde', () => {
    const strikes = (behind: boolean) => {
      let n = 0;
      for (let s = 1; s <= 8; s++) {
        const m = createMatch('boxing', 'boxing', s);
        m.round = 3;
        m.fighters[0].x = 560;
        m.fighters[1].x = 640;
        const card: [number, number] = behind ? [10, 9] : [9, 10];
        m.cards = [[card, card], [card, card], [card, card]];
        const ai = new AiController(s * 5 + 2);
        for (let t = 0; t < 600 && !m.result; t++) {
          const was = m.fighters[1].action.kind;
          stepMatch(m, [NO_INTENT, ai.decide(m, 1)]);
          if (m.fighters[1].action.kind === 'strike' && was !== 'strike') n++;
        }
      }
      return n;
    };
    expect(strikes(true)).toBeGreaterThan(strikes(false) * 1.1);
  });
});

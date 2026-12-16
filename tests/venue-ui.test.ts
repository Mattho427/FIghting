import { describe, expect, test } from 'vitest';
import { cuesFor } from '../src/audio/cues';
import { careerVenue, unlockedVenues } from '../src/career/venue';
import { createCareer, type Offer } from '../src/career/state';
import { acceptOffer, beginDay } from '../src/career/week';
import { createProfile, defaultAppearance } from '../src/progress/profile';
import { STYLE_ORDER } from '../src/sim/styles';
import { VENUES } from '../src/sim/venue';
import { createContext } from '../src/ui/context';
import { FightNightScreen } from '../src/ui/fightnight';
import { FightScreen, SelectScreen, quickSetup, type Screen } from '../src/ui/screens';
import { fakeCtx } from './fakecanvas';
import { drawVenueBack } from '../src/render/venues';
import { FakeKeys, Marker, MemoryStore, key, step } from './uikeys';

const textsOf = (s: { draw(ctx: CanvasRenderingContext2D): void }): string => {
  const f = fakeCtx();
  s.draw(f.ctx);
  return f.texts.join(' | ');
};

describe('ort wählen', () => {
  test('schnellkampf: ↑/↓ wechselt den ort, enter startet dort', () => {
    const k = new FakeKeys();
    let s: Screen = new SelectScreen(STYLE_ORDER, () => new Marker('title'));
    expect(textsOf(s)).toContain('ORT: RING');
    s = key(s, k, 'ArrowDown');
    s = key(s, k, 'ArrowDown');
    expect(textsOf(s)).toContain(`ORT: ${VENUES.garage.name.toUpperCase()}`);
    s = key(s, k, 'ArrowUp');
    s = key(s, k, 'KeyS');
    s = key(s, k, 'Enter');
    s = key(s, k, 'Enter');
    expect(s).toBeInstanceOf(FightScreen);
    const f = s as FightScreen;
    expect(f.match.config.venue).toBe('garage');
    expect(f.rematch().match.config.venue).toBe('garage');
    // nach dem kampf zurück in die auswahl: der ort bleibt gewählt
    const back = f.setup.onEnd(f.match);
    expect(textsOf(back)).toContain(`ORT: ${VENUES.garage.name.toUpperCase()}`);
  });

  test('ohne wahl ist es der ring', () => {
    const k = new FakeKeys();
    let s: Screen = new SelectScreen(STYLE_ORDER, () => new Marker('title'));
    s = key(s, k, 'Enter');
    s = key(s, k, 'Enter');
    expect((s as FightScreen).match.config.venue ?? 'ring').toBe('ring');
    expect(quickSetup('boxing', 'judo', 1).config?.venue ?? 'ring').toBe('ring');
  });

  test('karriere: orte nach bekanntheit, rivale im höchsten', () => {
    expect(unlockedVenues(0)).toEqual(['ring']);
    expect(unlockedVenues(30)).toEqual(['ring', 'warehouse', 'garage']);
    expect(unlockedVenues(100)).toHaveLength(6);
    const c = createCareer(1);
    c.fame = 30;
    const low = c.ladder[c.ladder.length - 1];
    const offer: Offer = { opponent: low, mainEvent: false, underdog: false, rival: false, rematch: false, limit: 80 };
    const seen = new Set<string>();
    for (let day = 0; day < 21; day += 7) {
      c.day = day;
      seen.add(careerVenue(c, offer));
    }
    expect([...seen].sort()).toEqual(['garage', 'ring', 'warehouse']);
    expect(careerVenue(c, { ...offer, rival: true })).toBe('garage');
    expect(careerVenue(c, { ...offer, opponent: c.ladder[0] })).toBe('garage');
    c.fame = 0;
    expect(careerVenue(c, { ...offer, rival: true })).toBe('ring');
  });

  test('karriere: das plakat nennt den ort und der kampf findet dort statt', () => {
    const p = createProfile('Kim', 'boxing', defaultAppearance('boxing'), 'k1');
    p.career = createCareer(1);
    p.career.fame = 45;
    const ctx = createContext(new MemoryStore([p, null, null]), [p, null, null]);
    ctx.active = 0;
    beginDay(p);
    acceptOffer(p, 0);
    p.career.day = 5;
    const k = new FakeKeys();
    const want = careerVenue(p.career, p.career.booked!);
    let s: Screen = step(new FightNightScreen(ctx, () => new Marker('hub')), k);
    expect(textsOf(s)).toContain(VENUES[want].name.toUpperCase());
    s = key(s, k, 'Enter');
    s = key(s, k, 'Enter');
    expect((s as FightScreen).match.config.venue).toBe(want);
  });

  test('dach: die haut ist nass', () => {
    const dry = new FightScreen(quickSetup('boxing', 'judo', 1));
    const wet = new FightScreen({ ...quickSetup('boxing', 'judo', 1), config: { venue: 'roof' } });
    expect(dry.lookOf(0).sweat ?? 0).toBeLessThan(0.7);
    expect(wet.lookOf(0).sweat ?? 0).toBeGreaterThanOrEqual(0.7);
  });

  test('einblendungen über dem kämpfer, autos blinken beim alarm', () => {
    const s = new FightScreen({ ...quickSetup('boxing', 'judo', 1), config: { venue: 'garage' } });
    const popups = () => (s as unknown as { popups: { text: string; world: boolean }[] }).popups;
    s.handleEvents([
      { type: 'slip', side: 0, x: 500, text: 'AUSGERUTSCHT!' },
      { type: 'shove', side: 1, x: 900, text: 'ZURÜCK REIN!' },
    ]);
    expect(popups().filter((p) => p.world).map((p) => p.text)).toEqual(['AUSGERUTSCHT!', 'ZURÜCK REIN!']);
    expect(s.alarm).toBe(0);
    s.handleEvents([{ type: 'carAlarm', side: 1, x: 1140, text: 'ALARMANLAGE!' }]);
    expect(s.alarm).toBeGreaterThan(0);
    const quiet = fakeCtx();
    drawVenueBack(quiet.ctx, 'garage', 10, 0, 0);
    const loud = fakeCtx();
    drawVenueBack(loud.ctx, 'garage', 10, 0, 1);
    expect(loud.draws()).toBeGreaterThan(quiet.draws());
  });

  test('töne: rutschen, schubsen, autoalarm', () => {
    expect(cuesFor([{ type: 'carAlarm', x: 1000 }]).map((c) => c.kind)).toContain('alarm');
    expect(cuesFor([{ type: 'slip', x: 600 }]).map((c) => c.kind)).toContain('shuffle');
    expect(cuesFor([{ type: 'shove', x: 300 }]).map((c) => c.kind)).toContain('grab');
  });
});

import { afterEach, expect, test } from 'vitest';
import { RecordingSink, setSound } from '../src/audio/sound';
import { FIGHT_DAY } from '../src/career/state';
import { acceptOffer, beginDay } from '../src/career/week';
import { createProfile, defaultAppearance } from '../src/progress/profile';
import { VIEW_H } from '../src/render/arena';
import { clampCam } from '../src/render/townScene';
import { HUB_ENTRIES, SPOTS, buildingOf } from '../src/town/map';
import { hangouts, streetLine } from '../src/town/people';
import { spawnFor } from '../src/town/walk';
import { createContext } from '../src/ui/context';
import { HubScreen } from '../src/ui/hub';
import type { Screen } from '../src/ui/screens';
import { fakeCtx } from './fakecanvas';
import { FakeKeys, Marker, MemoryStore, key, step } from './uikeys';

function setup() {
  const p = createProfile('Kim', 'boxing', defaultAppearance('boxing'), 'k1');
  const store = new MemoryStore([p, null, null]);
  const ctx = createContext(store, [p, null, null]);
  ctx.active = 0;
  return { p, store, ctx, k: new FakeKeys(), back: () => new Marker('title') };
}

const textsOf = (s: Screen): string[] => {
  const f = fakeCtx();
  s.draw(f.ctx);
  return f.texts;
};

afterEach(() => setSound(null));

test('startet vor der haustür, ohne startpunkt ebenfalls', () => {
  const { ctx, back } = setup();
  const s = new HubScreen(ctx, back);
  expect(s.name).toBe('hub');
  expect(s.near).toBe('home');
  expect(s.pos).toEqual({ x: spawnFor('home').x, y: spawnFor('home').y });
  const j = new HubScreen(ctx, back, 'judo');
  expect(j.near).toBe('judo');
});

test('pfeil halten bewegt die figur, loslassen hält sie an, gegend-name blendet beim wechsel ein', () => {
  const { ctx, k, back } = setup();
  const s = new HubScreen(ctx, back);
  const y0 = s.pos.y;
  k.hold('ArrowDown');
  step(s, k, 60);
  expect(s.pos.y).toBeGreaterThan(y0 + 100);
  k.release('ArrowDown');
  step(s, k, 15);
  const p = { ...s.pos };
  step(s, k, 5);
  expect(s.pos).toEqual(p);

  const h = new HubScreen(ctx, back, 'home');
  step(h, k);
  expect(h.banner).toBe('WOHNVIERTEL');
  step(h, k, 200);
  expect(h.banner).toBeNull();
});

test('enter vor jeder tür öffnet das richtige ziel; zurück steht man vor derselben tür', () => {
  const { ctx, k, back } = setup();
  for (const e of HUB_ENTRIES) {
    const h = new HubScreen(ctx, back);
    step(h, k);
    h.placeAt(e);
    let s: Screen = key(h, k, 'Enter');
    const want = e === 'home' ? 'home' : e === 'underground' ? 'ranking' : e === 'fitness' ? 'fitness' : 'gym';
    expect(s.name, e).toBe(want);
    s = key(s, k, 'Escape');
    expect(s.name, e).toBe('hub');
    const back2 = s as HubScreen;
    expect(back2.near, e).toBe(e);
    expect(back2.pos, e).toEqual({ x: spawnFor(e).x, y: spawnFor(e).y });
  }
});

test('vor dem eisenwerk: enter öffnet das fitnessstudio', () => {
  const { ctx, k, back } = setup();
  const h = new HubScreen(ctx, back);
  step(h, k);
  h.placeAt('fitness');
  let s: Screen = key(h, k, 'Enter');
  expect(s.name).toBe('fitness');
  s = key(s, k, 'Escape');
  expect(s.name).toBe('hub');
  expect((s as HubScreen).near).toBe('fitness');
});

test('samstag mit zusage: die underground-tür führt zum kampfabend', () => {
  const { p, ctx, k, back } = setup();
  beginDay(p);
  acceptOffer(p, 0);
  p.career.day = FIGHT_DAY;
  const h = new HubScreen(ctx, back, 'underground');
  const s = key(step(h, k), k, 'Enter');
  expect(s.name).toBe('fightnight');
});

test('zurück aus dem gym steht man vor derselben tür, kamera ohne sprung', () => {
  const { ctx, k, back } = setup();
  const h = new HubScreen(ctx, back);
  step(h, k);
  k.hold('ArrowRight');
  h.placeAt('karate');
  let s = key(h, k, 'Enter');
  expect(s.name).toBe('gym');
  k.release('ArrowRight');
  s = key(s, k, 'Escape');
  expect(s.name).toBe('hub');
  const t = s as HubScreen;
  const want = clampCam(spawnFor('karate').x, spawnFor('karate').y);
  expect(t.near).toBe('karate');
  expect(t.camera).toEqual(want);
  step(t, k);
  expect(t.camera).toEqual(want);
  expect(t.near).toBe('karate');
});

test('enter abseits einer tür tut nichts, leertaste und j gehen auch hinein', () => {
  const { ctx, k, back } = setup();
  const h = new HubScreen(ctx, back);
  k.hold('ArrowDown');
  step(h, k, 40);
  k.release('ArrowDown');
  step(h, k, 15);
  expect(h.near).toBeNull();
  expect(key(h, k, 'Enter').name).toBe('hub');
  const a = new HubScreen(ctx, back, 'judo');
  expect(key(step(a, k), k, 'Space').name).toBe('gym');
  const b = new HubScreen(ctx, back, 'judo');
  expect(key(step(b, k), k, 'KeyJ').name).toBe('gym');
});

test('karte offen: kein laufen, kein betreten, esc schließt nur die karte', () => {
  const { ctx, k, back } = setup();
  const h = new HubScreen(ctx, back);
  let s = key(h, k, 'Tab');
  expect(h.mapOpen).toBe(true);
  const p = { ...h.pos };
  k.hold('ArrowUp');
  step(h, k, 30);
  k.release('ArrowUp');
  expect(h.pos).toEqual(p);
  s = key(h, k, 'Enter');
  expect(s.name).toBe('hub');
  s = key(h, k, 'Escape');
  expect(s.name).toBe('hub');
  expect(h.mapOpen).toBe(false);
  key(h, k, 'Tab');
  key(h, k, 'Tab');
  expect(h.mapOpen).toBe(false);
  s = key(h, k, 'Escape');
  expect(s.name).toBe('title');
  expect(textsOf(new HubScreen(ctx, back))).not.toContain('STADTPLAN');
  const m = new HubScreen(ctx, back);
  key(m, k, 'Tab');
  expect(textsOf(m)).toContain('STADTPLAN');
});

test('klick auf die nahe tür geht hinein, klick daneben nicht', () => {
  const { ctx, k, back } = setup();
  const h = new HubScreen(ctx, back, 'boxing');
  step(h, k);
  const d = buildingOf('boxing').door!;
  const { camX, camY } = h.camera;
  expect(h.click(5, 5)).toBeNull();
  expect(h.click(d.x - camX, d.y - camY - 30)?.name).toBe('gym');
  // vor keiner Tür: auch ein Klick auf eine Tür im Bild öffnet nichts
  const f = new HubScreen(ctx, back, 'boxing');
  k.hold('ArrowDown');
  step(f, k, 40);
  k.release('ArrowDown');
  step(f, k, 15);
  expect(f.near).toBeNull();
  expect(f.click(d.x - f.camera.camX, d.y - f.camera.camY - 30)).toBeNull();
});

test('schritte klingen beim laufen, nicht im stand', () => {
  const { ctx, k, back } = setup();
  const rec = new RecordingSink();
  setSound(rec);
  const h = new HubScreen(ctx, back);
  step(h, k, 60);
  expect(rec.played.filter((c) => c === 'step')).toHaveLength(0);
  k.hold('ArrowDown');
  step(h, k, 60);
  k.release('ArrowDown');
  expect(rec.played.filter((c) => c === 'step').length).toBeGreaterThanOrEqual(2);
});

test('fußzeile und anzeige', () => {
  const { p, ctx, k, back } = setup();
  const h = new HubScreen(ctx, back);
  step(h, k);
  let all = textsOf(h);
  expect(all).toContain('Pfeiltasten laufen · Enter hinein · Tab Karte · Esc Titelbild');
  expect(all).toContain('KIM');
  expect(all.join(' ')).toMatch(/Montag/);
  expect(all).toContain('ZUHAUSE');
  beginDay(p);
  acceptOffer(p, 0);
  p.career.day = FIGHT_DAY;
  all = textsOf(h);
  expect(all).toContain('Heute Kampfabend!');
});

test('gegner unterwegs: sprechblase nur in der nähe', () => {
  const { p, ctx, k, back } = setup();
  let day = -1;
  for (let d = 0; d < 400 && day < 0; d++) {
    if (hangouts({ ...p.career, day: d }).some((h) => h.spot === 'underground')) day = d;
  }
  expect(day).toBeGreaterThanOrEqual(0);
  p.career.day = day;
  const who = hangouts(p.career).find((h) => h.spot === 'underground')!;
  expect(who).toMatchObject(SPOTS.underground);
  const line = streetLine(p.career, who.id);
  const h = new HubScreen(ctx, back, 'underground');
  step(h, k);
  expect(textsOf(h).join(' ')).toContain(line.split(' ')[0]);
  expect(textsOf(h).join(' ')).toContain(line.split(' ').at(-1)!);
  h.placeAt('home');
  step(h, k);
  expect(textsOf(h).join(' ')).not.toContain(line.split(' ').at(-1)!);
});

test('steht die figur unten im bild, rückt die tür-info nach oben (verdeckt die figur nicht)', () => {
  const { ctx, k, back } = setup();
  const ys = (s: HubScreen, word: string): number[] => {
    const f = fakeCtx();
    const out: number[] = [];
    const c = new Proxy(f.ctx, {
      get(t, key) {
        if (key === 'fillText') return (str: string, _x: number, y: number) => { if (str === word) out.push(y); };
        return Reflect.get(t, key);
      },
    });
    s.draw(c);
    return out;
  };
  const low = new HubScreen(ctx, back, 'underground');
  step(low, k);
  const lowScreenY = low.pos.y - low.camera.camY;
  expect(lowScreenY).toBeGreaterThan(VIEW_H - 220);
  expect(Math.max(...ys(low, 'UNDERGROUND'))).toBeLessThan(lowScreenY - 80);
  const mid = new HubScreen(ctx, back, 'home');
  step(mid, k);
  expect(Math.max(...ys(mid, 'ZUHAUSE'))).toBeGreaterThan(VIEW_H - 160);
});

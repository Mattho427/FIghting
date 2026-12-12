import { expect, test } from 'vitest';
import { opponentById } from '../src/career/roster';
import { FIGHT_DAY } from '../src/career/state';
import { acceptOffer, beginDay, sleep, train } from '../src/career/week';
import { applyFight } from '../src/career/night';
import { createProfile, defaultAppearance } from '../src/progress/profile';
import { HUB_ENTRIES } from '../src/town/map';
import { createContext } from '../src/ui/context';
import { HomeScreen } from '../src/ui/home';
import { HubScreen } from '../src/ui/hub';
import { MorningScreen } from '../src/ui/morning';
import { FightNightScreen } from '../src/ui/fightnight';
import { RankingScreen } from '../src/ui/ranking';
import { FightScreen } from '../src/ui/screens';
import type { Screen } from '../src/ui/screens';
import { fakeCtx } from './fakecanvas';
import { FakeKeys, Marker, MemoryStore, key, step } from './uikeys';

function setup() {
  const p = createProfile('Kim', 'boxing', defaultAppearance('boxing'), 'k1');
  const store = new MemoryStore([p, null, null]);
  const ctx = createContext(store, [p, null, null]);
  ctx.active = 0;
  return { p, store, ctx, k: new FakeKeys(), back: () => new Marker('hub') };
}

const textsOf = (s: Screen): string => {
  const f = fakeCtx();
  s.draw(f.ctx);
  return f.texts.join(' | ');
};

test('viertel: die spind-tür ist jetzt das zuhause', () => {
  expect(HUB_ENTRIES).toContain('home');
  expect(HUB_ENTRIES).not.toContain('locker');
});

test('zuhause: schlafen bringt den nächsten tag, morgenmeldung, speichert', () => {
  const { p, store, ctx, k, back } = setup();
  p.career.energy = 10;
  let s: Screen = step(new HomeScreen(ctx, back), k);
  expect(s.name).toBe('home');
  s = key(s, k, 'Enter');
  expect(s.name).toBe('morning');
  expect(p.career.day).toBe(1);
  expect(p.career.energy).toBe(100);
  expect(store.saves.length).toBeGreaterThanOrEqual(1);
  expect(store.saves.at(-1)![1]!.career.day).toBe(1);
  expect(textsOf(s)).toMatch(/DIENSTAG/);
  s = key(s, k, 'Enter');
  expect(s.name).toBe('hub');
});

test('samstag mit zusage: schlafen fragt erst nach', () => {
  const { p, ctx, k, back } = setup();
  beginDay(p);
  acceptOffer(p, 0);
  p.career.day = FIGHT_DAY;
  let s: Screen = step(new HomeScreen(ctx, back), k);
  s = key(s, k, 'Enter');
  expect(s.name).toBe('home');
  expect((s as HomeScreen).confirming).toBe(true);
  expect(textsOf(s)).toMatch(/verpasst/);
  s = key(s, k, 'Escape');
  expect((s as HomeScreen).confirming).toBe(false);
  expect(p.career.day).toBe(FIGHT_DAY);
  s = key(s, k, 'Enter');
  s = key(s, k, 'Enter');
  expect(s.name).toBe('morning');
  expect(p.career.booked).toBeNull();
  expect(p.career.day).toBe(FIGHT_DAY + 1);
});

test('morgenmeldung am montag zeigt das angebot', () => {
  const { p, ctx, k } = setup();
  const s = step(new MorningScreen(ctx, () => new Marker('hub')), k);
  expect(p.career.offers.length).toBe(1);
  const nick = opponentById(p.career.offers[0].opponent)!.nickname;
  const all = textsOf(s);
  expect(all).toMatch(/WOCHE 1/);
  expect(all).toMatch(/MONTAG/);
  expect(all).toContain(nick);
});

test('viertel zeigt wochentag und energie, samstags mit zusage den kampfabend', () => {
  const { p, ctx, k, back } = setup();
  p.career.energy = 70;
  let s: Screen = step(new HubScreen(ctx, back), k);
  let all = textsOf(s);
  expect(all).toMatch(/Montag/);
  expect(all).toMatch(/70/);
  beginDay(p);
  acceptOffer(p, 0);
  p.career.day = FIGHT_DAY;
  s = step(s, k);
  all = textsOf(s);
  expect(all).toMatch(/Samstag/);
  expect(all).toMatch(/Heute Kampfabend/);
});

test('spind ist über zuhause erreichbar und führt zurück ins zuhause', () => {
  const { ctx, k, back } = setup();
  let s: Screen = step(new HomeScreen(ctx, back), k);
  s = key(s, k, 'ArrowDown');
  s = key(s, k, 'Enter');
  expect(s.name).toBe('locker');
  s = key(s, k, 'Escape');
  expect(s.name).toBe('home');
  s = key(s, k, 'Escape');
  expect(s.name).toBe('hub');
});

test('viertel: tür zuhause öffnet das zuhause', () => {
  const { ctx, k, back } = setup();
  let s: Screen = step(new HubScreen(ctx, back, 'home'), k);
  s = key(s, k, 'Enter');
  expect(s.name).toBe('home');
});

/** Tickt, solange der Bildschirm noch derselbe ist (höchstens n Mal). */
function until(s: Screen, k: FakeKeys, name: string, n = 9000): Screen {
  let cur = s;
  for (let i = 0; i < n && cur.name === name; i++) cur = step(cur, k);
  return cur;
}

const UG = 'underground';

test('rangliste: angebot zusagen bucht den kampf und speichert', () => {
  const { p, store, ctx, k, back } = setup();
  beginDay(p);
  const offered = p.career.offers[0].opponent;
  let s: Screen = step(new RankingScreen(ctx, back), k);
  expect(s.name).toBe('ranking');
  expect((s as RankingScreen).actions[0]).toBe('accept:0');
  expect(textsOf(s)).toContain(`„${opponentById(offered)!.nickname}“`);
  s = key(s, k, 'Enter');
  expect(p.career.booked?.opponent).toBe(offered);
  expect(store.saves.at(-1)![1]!.career.booked?.opponent).toBe(offered);
  expect(textsOf(s)).toMatch(/Zugesagt/);
});

test('rangliste: absagen entfernt das angebot', () => {
  const { p, ctx, k, back } = setup();
  beginDay(p);
  let s: Screen = step(new RankingScreen(ctx, back), k);
  s = key(s, k, 'ArrowDown');
  expect((s as RankingScreen).actions[(s as RankingScreen).selected]).toBe('decline:0');
  s = key(s, k, 'Enter');
  expect(p.career.offers).toHaveLength(0);
  expect(p.career.booked).toBeNull();
});

test('rangliste: trainingskampf kostet 20 energie und ändert nichts an der karriere', () => {
  const { p, ctx, k, back } = setup();
  beginDay(p);
  const before = structuredClone(p.career);
  let s: Screen = step(new RankingScreen(ctx, back), k);
  const r = s as RankingScreen;
  while (r.actions[r.selected] !== 'training') s = key(s, k, 'ArrowDown');
  s = key(s, k, 'Enter');
  expect(s.name).toBe('underground');
  expect(textsOf(s)).toMatch(/TRAININGSKAMPF/);
  s = key(s, k, 'Enter');
  expect(s.name).toBe('fight');
  expect(p.career.energy).toBe(80);
  expect({ ...p.career, energy: 100, fresh: true }).toEqual(before);
});

test('rangliste: links/rechts blättert durch die kämpfer', () => {
  const { p, ctx, k, back } = setup();
  let s: Screen = step(new RankingScreen(ctx, back), k);
  s = key(s, k, 'ArrowLeft');
  const r = s as RankingScreen;
  expect(r.view).toBe(p.career.ladder.length - 2);
  expect(textsOf(s)).toContain(opponentById(p.career.ladder[r.view])!.origin.split(' ')[0]);
});

test('samstag mit zusage: tür führt zum kampfabend, über plakat und gegenüberstellung in den karriere-kampf', () => {
  const { p, ctx, k, back } = setup();
  beginDay(p);
  acceptOffer(p, 0);
  const opp = opponentById(p.career.booked!.opponent)!;
  p.career.day = FIGHT_DAY;
  p.career.energy = 45;
  let s: Screen = step(new HubScreen(ctx, back, UG), k);
  s = key(s, k, 'Enter');
  expect(s.name).toBe('fightnight');
  expect((s as FightNightScreen).phase).toBe('card');
  expect(textsOf(s)).toContain(`„${opp.nickname}“`);
  s = key(s, k, 'Enter');
  expect((s as FightNightScreen).phase).toBe('faceoff');
  const all = textsOf(s);
  expect(Object.values(opp.lines).flat().some((l) => all.includes(l))).toBe(true);
  s = key(s, k, 'Enter');
  expect(s.name).toBe('fight');
  const f = s as FightScreen;
  expect(f.setup.mode).toBe('career');
  expect(f.match.fighters[0].stamina).toBe(60);
  expect(f.setup.names[1]).toBe(opp.name.toUpperCase());
});

test('kampfabend: ergebnis wird vor dem ergebnisbildschirm gespeichert, zweiter besuch zeigt „Kampfabend vorbei"', () => {
  const { p, store, ctx, k, back } = setup();
  beginDay(p);
  acceptOffer(p, 0);
  p.career.day = FIGHT_DAY;
  let s: Screen = step(new FightNightScreen(ctx, back), k);
  s = key(key(s, k, 'Enter'), k, 'Enter');
  const f = s as FightScreen;
  s = step(s, k, 111);
  f.match.fighters[1].health = 0;
  s = until(s, k, 'fight', 3000);
  expect(s.name).toBe('fightnight');
  expect((s as FightNightScreen).phase).toBe('result');
  expect(p.career.record.wins).toBe(1);
  expect(store.saves.at(-1)![1]!.career.record.wins).toBe(1);
  expect(textsOf(s)).toMatch(/SIEG/);
  s = key(s, k, 'Enter');
  expect(s.name).toBe('fightnight');
  s = step(s, k, 25);
  s = key(s, k, 'Enter');
  expect(s.name).toBe('hub');
  s = step(new HubScreen(ctx, back, UG), k);
  s = key(s, k, 'Enter');
  expect(s.name).toBe('ranking');
  expect(textsOf(s)).toMatch(/Kampfabend vorbei/);
  expect(p.career.record.wins).toBe(1);
});

test('samstag ohne zusage: rangliste mit hinweis', () => {
  const { p, ctx, k, back } = setup();
  p.career.day = FIGHT_DAY;
  let s: Screen = step(new HubScreen(ctx, back, UG), k);
  s = key(s, k, 'Enter');
  expect(s.name).toBe('ranking');
  expect(textsOf(s)).toMatch(/nicht auf der Karte/);
});

test('kampfabend: neu laden mitten im kampf zählt beim nächsten besuch als aufgegeben', () => {
  const { p, store, ctx, k, back } = setup();
  beginDay(p);
  acceptOffer(p, 0);
  p.career.day = FIGHT_DAY;
  let s: Screen = step(new FightNightScreen(ctx, back), k);
  s = key(key(s, k, 'Enter'), k, 'Enter');
  expect(s.name).toBe('fight');
  // Der Kampf läuft: der Stand ist schon gespeichert, mit dem begonnenen Kampf
  const saved = store.saves.at(-1)![1]!;
  expect(saved.career.booked?.started).toBe(true);
  // „Neu laden“: frischer Bildschirm mit dem gespeicherten Stand
  ctx.slots[0] = saved;
  s = step(new FightNightScreen(ctx, back), k);
  expect((s as FightNightScreen).phase).toBe('result');
  expect(textsOf(s)).toMatch(/AUFGEGEBEN/);
  expect(saved.career.record.losses).toBe(1);
  expect(saved.career.booked).toBeNull();
});

test('weiterspielen nach dem training: kein „guten morgen“, kein „erholt vom kampf“', () => {
  const { p, ctx, k } = setup();
  train(p, 'boxing', 'drill', 0.8);
  const all = textsOf(step(new MorningScreen(ctx, () => new Marker('hub')), k));
  expect(all).toMatch(/WEITER GEHT/);
  expect(all).not.toMatch(/GUTEN MORGEN/);
  expect(all).not.toMatch(/erholt/);
});

test('samstagabend nach dem kampf: guten abend, kampfabend vorbei', () => {
  const { p, ctx, k } = setup();
  beginDay(p);
  acceptOffer(p, 0);
  p.career.day = FIGHT_DAY;
  applyFight(p, { winner: 'player', method: 'KO', share: 0.7 });
  const all = textsOf(step(new MorningScreen(ctx, () => new Marker('hub')), k));
  expect(all).toMatch(/GUTEN ABEND/);
  expect(all).toMatch(/Kampfabend ist vorbei/);
});

test('nach dem schlafen wieder guten morgen, mit erholungs-hinweis nach hartem kampf', () => {
  const { p, ctx, k } = setup();
  beginDay(p);
  acceptOffer(p, 0);
  p.career.day = FIGHT_DAY;
  applyFight(p, { winner: 'opponent', method: 'KO', share: 0.2 });
  sleep(p);
  const all = textsOf(step(new MorningScreen(ctx, () => new Marker('hub')), k));
  expect(all).toMatch(/GUTEN MORGEN/);
  expect(all).toMatch(/erholt/);
});

test('zuhause nach abgebrochenem kampf: keine „verpasst“-warnung, sondern der hinweis auf die aufgabe', () => {
  const { p, ctx, k, back } = setup();
  beginDay(p);
  acceptOffer(p, 0);
  p.career.day = FIGHT_DAY;
  p.career.booked!.started = true;
  let s: Screen = step(new HomeScreen(ctx, back), k);
  let all = textsOf(s);
  expect(all).toMatch(/zählt als Aufgabe/);
  expect(all).not.toMatch(/Heute Abend ist dein Kampf/);
  s = key(s, k, 'Enter');
  all = textsOf(s);
  expect(all).not.toMatch(/verpasst/);
  expect(s.name).toBe('morning');
  expect(p.career.record.losses).toBe(1);
});

test('zuhause und spind zeigen kraft, kondition und muskeln', async () => {
  const { p, ctx, back } = setup();
  p.fitness.muscle = 37.6;
  const { LockerScreen } = await import('../src/ui/locker');
  for (const s of [new HomeScreen(ctx, back), new LockerScreen(ctx, back)]) {
    const all = textsOf(s);
    expect(all, s.name).toContain('Muskeln');
    expect(all, s.name).toContain('Schlagkraft');
    expect(all, s.name).toContain('Kondition');
    expect(all, s.name).toMatch(/\b38\b/);
  }
});

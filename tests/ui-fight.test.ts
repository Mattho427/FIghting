import { expect, test } from 'vitest';
import { buildStyle, createProfile, defaultAppearance, knownSubs } from '../src/progress/profile';
import { visitGym } from '../src/progress/training';
import type { FighterProfile } from '../src/progress/types';
import { createMatch } from '../src/sim/match';
import { STYLES, STYLE_ORDER } from '../src/sim/styles';
import type { StyleStats } from '../src/sim/types';
import { createContext } from '../src/ui/context';
import { GymScreen } from '../src/ui/gym';
import { LOCKER_SLOTS, LockerScreen } from '../src/ui/locker';
import { TECHNIQUES } from '../src/progress/techniques';
import { FightScreen, SelectScreen, quickSetup, type Screen, PROMOTER_TICKS } from '../src/ui/screens';
import { SparringResultScreen, sparringQuality, sparringSetup } from '../src/ui/sparring';
import { UndergroundScreen } from '../src/ui/underground';
import { FightNightScreen } from '../src/ui/fightnight';
import { acceptOffer, beginDay } from '../src/career/week';
import { fakeCtx } from './fakecanvas';
import { drawArena } from '../src/render/arena';
import { FakeKeys, Marker, MemoryStore, key, step } from './uikeys';
import { RecordingSink, setSound } from '../src/audio/sound';

function setup(base: FighterProfile['baseStyle'] = 'boxing') {
  const p = createProfile('Kim', base, defaultAppearance(base), 'k1');
  const store = new MemoryStore([p, null, null]);
  const ctx = createContext(store, [p, null, null]);
  ctx.active = 0;
  return { p, store, ctx, k: new FakeKeys(), back: () => new Marker('hub') };
}

/** Tickt, solange der Bildschirm noch derselbe ist (höchstens n Mal). */
function until(s: Screen, k: FakeKeys, name: string, n = 9000): Screen {
  let cur = s;
  for (let i = 0; i < n && cur.name === name; i++) cur = step(cur, k);
  return cur;
}

const KO = /K\.O\./;

test('sparring endet nach einer runde und bringt ep', () => {
  const { p, store, ctx, k, back } = setup('boxing');
  let s: Screen = new GymScreen(ctx, 'boxing', back);
  s = key(s, k, 'ArrowDown');
  s = key(s, k, 'ArrowDown');
  s = key(s, k, 'Enter');
  expect(s.name).toBe('fight');
  const f = s as FightScreen;
  expect(f.setup.mode).toBe('sparring');
  expect(f.match.config.rounds).toBe(1);
  expect(f.match.config.damageScale).toBe(0.5);
  const factor = Math.min(1, 0.45 + 0.12 * 1);
  expect(f.match.fighters[1].style.stats.power).toBe(Math.max(1, Math.round(STYLES.boxing.stats.power * factor)));
  expect(f.match.fighters[0].style.stats).toEqual(p.stats);
  s = until(s, k, 'fight');
  expect(f.match.result).not.toBeNull();
  expect(f.match.round).toBe(1);
  expect(s.name).toBe('sparringResult');
  const r = s as SparringResultScreen;
  expect(r.session.xp).toBe(Math.round(15 + 55 * sparringQuality(f.match)));
  expect(p.ranks.boxing?.xp).toBe(r.session.xp);
  expect(store.saves).toHaveLength(1);
  expect(store.saves[0][1]?.ranks.boxing?.xp).toBe(r.session.xp);
  s = step(s, k, 40);
  s = key(s, k, 'Enter');
  expect(s.name).toBe('gym');
});

test('sparring: nach ablauf der runde ist schluss, keine zweite runde', () => {
  const { ctx, k, back } = setup('boxing');
  let s: Screen = new FightScreen(sparringSetup(ctx, 'boxing', back, 3));
  s = step(s, k, 111);
  const f = s as FightScreen;
  f.match.roundTicks = f.match.config.roundTicks - 2;
  s = step(s, k, 5);
  expect(f.match.phase).toBe('over');
  expect(f.match.round).toBe(1);
  expect(['Entscheidung', 'Unentschieden']).toContain(f.match.result?.method);
});

test('sparring-qualität: anteil der eigenen punkte, mit sieg mindestens 0.6', () => {
  const m = createMatch('boxing', 'boxing', 1, { rounds: 1 });
  expect(sparringQuality(m)).toBe(0);
  m.score[0] = [30, 10];
  expect(sparringQuality(m)).toBeCloseTo(0.75);
  m.score[0] = [10, 30];
  expect(sparringQuality(m)).toBeCloseTo(0.25);
  m.result = { winner: 0, method: 'KO', round: 1, timeTicks: 100, detail: '' };
  expect(sparringQuality(m)).toBeCloseTo(0.6);
});

test('sparring: gesundheit 0 → trainer bricht ab, kein ko-text', () => {
  // Ringerhalle: in Kalles Boxkeller hängt ein „K.O.!“-Plakat an der Wand
  const { p, ctx, k, back } = setup('wrestling');
  let s: Screen = new FightScreen(sparringSetup(ctx, 'wrestling', back, 5));
  s = step(s, k, 120);
  const f = s as FightScreen;
  expect(f.match.result).toBeNull();
  f.match.fighters[0].health = 0;
  s = step(s, k);
  expect(f.match.result?.winner).toBe(1);
  const fake = fakeCtx();
  f.draw(fake.ctx);
  expect(fake.texts).toContain('TRAINER BRICHT AB');
  expect(fake.texts.some((t) => KO.test(t))).toBe(false);
  s = until(s, k, 'fight', 400);
  expect(s.name).toBe('sparringResult');
  fake.reset();
  s.draw(fake.ctx);
  expect(fake.texts).toContain('TRAINER BRICHT AB');
  expect(fake.texts.some((t) => KO.test(t))).toBe(false);
  expect(p.ranks.wrestling!.xp).toBeGreaterThanOrEqual(15);
});

test('underground mit neuling-gegner nutzt 55 % der werte', () => {
  const { p, store, ctx, k, back } = setup('boxing');
  let s: Screen = new UndergroundScreen(ctx, back);
  s = key(s, k, 'ArrowLeft');
  const u = s as UndergroundScreen;
  expect(u.opponent).toBe('kungfu');
  expect(u.strength).toBe('Neuling');
  s = key(s, k, 'Enter');
  expect(s.name).toBe('fight');
  const f = s as FightScreen;
  expect(f.setup.mode).toBe('underground');
  for (const [stat, v] of Object.entries(STYLES.kungfu.stats) as [keyof StyleStats, number][]) {
    expect(f.match.fighters[1].style.stats[stat]).toBe(Math.max(1, Math.round(v * 0.55)));
  }
  expect(f.match.fighters[0].style.stats).toEqual(p.stats);
  expect(f.match.fighters[0].style.name).toBe('Kim');
  expect(f.match.config.rounds).toBe(3);
  expect(f.match.config.damageScale).toBe(1);
  // kein Fortschritt außer der verbrauchten Energie: Kampf zu Ende, Ergebnis, zurück ins Viertel
  expect(p.career.energy).toBe(80);
  expect(store.saves).toHaveLength(1);
  const before = structuredClone(p);
  f.match.fighters[1].health = 0;
  // vor dem Underground-Kampf ruft erst der Promoter
  s = until(s, k, 'fight', 600 + PROMOTER_TICKS);
  expect(s.name).toBe('result');
  s = step(s, k, 40);
  s = key(s, k, 'Enter');
  expect(s.name).toBe('hub');
  expect(p).toEqual(before);
  expect(store.saves).toHaveLength(1);
});

test('spind: belegung ändern wirkt im nächsten kampf', () => {
  const { p, store, ctx, k, back } = setup('boxing');
  visitGym(p, 'wrestling');
  expect(p.loadout.shoot).toBe('boxing.shoot');
  let s: Screen = new LockerScreen(ctx, back);
  for (let i = 0; i < LOCKER_SLOTS.indexOf('shoot'); i++) s = key(s, k, 'ArrowDown');
  s = key(s, k, 'ArrowRight');
  expect(p.loadout.shoot).toBe('wrestling.shoot');
  s = key(s, k, 'Escape');
  expect(s.name).toBe('hub');
  expect(store.saves.at(-1)?.[1]?.loadout.shoot).toBe('wrestling.shoot');
  s = key(new UndergroundScreen(ctx, back), k, 'Enter');
  const f = s as FightScreen;
  expect(f.match.fighters[0].style.grappling.shoot).toEqual(STYLES.wrestling.grappling.shoot);
});

test('spind: submission ausschalten und aussehen ändern', () => {
  const { p, store, ctx, k, back } = setup('bjj');
  expect(knownSubs(p)).toEqual(['kimura']);
  let s: Screen = new LockerScreen(ctx, back);
  const rows = (s as LockerScreen).rows;
  for (let i = 0; i < rows.indexOf('sub:kimura'); i++) s = key(s, k, 'ArrowDown');
  s = key(s, k, 'Enter');
  expect(knownSubs(p)).toEqual([]);
  expect(buildStyle(p).submissions).toEqual([]);
  for (let i = rows.indexOf('sub:kimura'); i < rows.indexOf('look'); i++) s = key(s, k, 'ArrowDown');
  s = key(s, k, 'Enter');
  expect(s.name).toBe('create');
  const skin = p.appearance.skin;
  s = key(s, k, 'ArrowRight');
  for (let i = 0; i < 5; i++) s = key(s, k, 'Enter');
  expect(s.name).toBe('locker');
  expect(p.appearance.skin).not.toBe(skin);
  expect(p.baseStyle).toBe('bjj');
  expect(p.name).toBe('Kim');
  expect(store.saves.at(-1)?.[1]?.appearance.skin).toBe(p.appearance.skin);
});

test('schnellkampf läuft wie bisher', () => {
  const k = new FakeKeys();
  let s: Screen = new SelectScreen(STYLE_ORDER, () => new Marker('title'));
  s = key(s, k, 'Enter');
  s = key(s, k, 'ArrowRight');
  s = key(s, k, 'Enter');
  expect(s.name).toBe('fight');
  const f = s as FightScreen;
  expect(f.setup.mode).toBe('quick');
  expect(f.match.fighters[0].style.stats).toEqual(STYLES.boxing.stats);
  expect(f.match.fighters[1].style.stats).toEqual(STYLES.kickboxing.stats);
  expect(f.match.config.rounds).toBe(3);
  expect(f.match.config.damageScale).toBe(1);
  f.match.fighters[1].health = 0;
  s = until(s, k, 'fight', 600);
  expect(s.name).toBe('result');
  s = step(s, k, 40);
  const fake = fakeCtx();
  s.draw(fake.ctx);
  expect(fake.texts).toContain('SIEG!');
  expect(fake.texts.some((t) => t.startsWith('KO'))).toBe(true);
  // Revanche mit denselben Stilen
  s = key(s, k, 'KeyR');
  expect(s.name).toBe('fight');
  expect((s as FightScreen).match.fighters[1].style.name).toBe(STYLES.kickboxing.name);
  // Pause → Q → Auswahl → Esc → Titelbild
  s = key(s, k, 'Escape');
  s = key(s, k, 'KeyQ');
  expect(s.name).toBe('select');
  s = key(s, k, 'Escape');
  expect(s.name).toBe('title');
});

test('pause im intro: kein rundentext unter dem pause-schild', () => {
  const k = new FakeKeys();
  let s: Screen = new FightScreen(quickSetup('boxing', 'judo', 9));
  s = step(s, k, 10);
  s = key(s, k, 'Escape');
  const fake = fakeCtx();
  s.draw(fake.ctx);
  expect(fake.texts).toContain('PAUSE');
  expect(fake.texts).not.toContain('RUNDE 1');
});

test('karriere-kampf: startausdauer, ki-reaktion und zubehör kommen an', () => {
  const { k } = setup('boxing');
  const f = new FightScreen({
    ...quickSetup('boxing', 'judo', 5), mode: 'career', p1Stamina: 60, aiReaction: 10, crowd: 0.4,
    accessories: [[], ['tattooArm', 'scar']], onEnd: () => new Marker('done'),
  });
  expect(f.match.fighters[0].stamina).toBe(60);
  expect(f.match.fighters[1].stamina).toBe(100);
  expect(f.aiReaction).toBe(10);
  const fc = fakeCtx();
  f.draw(fc.ctx);
  step(f, k, 3);
  f.draw(fc.ctx);
  expect(fc.draws()).toBeGreaterThan(0);
});

test('karriere-kampf geht nach dem ergebnis direkt zu onEnd', () => {
  const { k } = setup('boxing');
  let s: Screen = new FightScreen({ ...quickSetup('boxing', 'judo', 5), mode: 'career', onEnd: () => new Marker('done') });
  s = step(s, k, 111);
  const f = s as FightScreen;
  f.match.fighters[1].health = 0;
  f.match.roundTicks = f.match.config.roundTicks - 1;
  f.match.round = f.match.config.rounds;
  s = until(s, k, 'fight', 3000);
  expect(f.match.result).not.toBeNull();
  expect(s.name).toBe('done');
});

test('weniger zuschauer bei kleinem crowd-wert', () => {
  const a = fakeCtx();
  const b = fakeCtx();
  drawArena(a.ctx, 10, 0, 1);
  drawArena(b.ctx, 10, 0, 0.3);
  expect(b.draws()).toBeLessThan(a.draws());
});

test('sparring kostet 40 energie und zeigt müde-hinweis unter 30', () => {
  const { p, ctx, k, back } = setup('boxing');
  p.career.energy = 20;
  let s: Screen = new FightScreen(sparringSetup(ctx, 'boxing', back, 3));
  s = step(s, k, 111);
  const f = s as FightScreen;
  f.match.roundTicks = f.match.config.roundTicks - 2;
  s = until(s, k, 'fight');
  expect(s.name).toBe('sparringResult');
  expect(p.career.energy).toBe(0);
  const fc = fakeCtx();
  step(s, k, 20).draw(fc.ctx);
  expect(fc.texts.join(' ')).toMatch(/halber Ertrag/);
});

test('karriere-kampf abbrechen zählt als niederlage', () => {
  const { p, ctx, k, back } = setup('boxing');
  beginDay(p);
  acceptOffer(p, 0);
  p.career.day = 5;
  let s: Screen = new FightNightScreen(ctx, back);
  s = key(key(s, k, 'Enter'), k, 'Enter');
  expect(s.name).toBe('fight');
  s = key(s, k, 'Escape');
  s = key(s, k, 'KeyQ');
  expect(s.name).toBe('fightnight');
  expect(p.career.record.losses).toBe(1);
  const fc = fakeCtx();
  s.draw(fc.ctx);
  expect(fc.texts.join(' ')).toMatch(/AUFGEGEBEN/);
});

test('ton: gong zum kampfbeginn, danach geräusche aus dem kampf', () => {
  const rec = new RecordingSink();
  setSound(rec);
  try {
    const k = new FakeKeys();
    let s: Screen = new FightScreen(quickSetup('boxing', 'muaythai', 7));
    s = step(s, k, 109);
    expect(rec.played).toEqual([]);
    s = step(s, k, 2);
    expect(rec.played).toEqual(['bell']);
    // Beide gehen aufeinander los: irgendwann trifft, blockt oder verfehlt jemand
    for (let i = 0; i < 600 && rec.played.length < 3; i++) {
      k.press(i % 20 < 10 ? 'ArrowRight' : 'KeyJ');
      s = step(s, k, 1);
    }
    expect(rec.played.length).toBeGreaterThan(1);
    expect((s as FightScreen).crowdFill).toBe(1);
  } finally {
    setSound(null);
  }
});

test('spind: blättern mit ←/→ speichert erst beim verlassen, dann einmal', () => {
  const { p, store, ctx, k, back } = setup('boxing');
  visitGym(p, 'wrestling');
  let s: Screen = new LockerScreen(ctx, back);
  for (let i = 0; i < LOCKER_SLOTS.indexOf('shoot'); i++) s = key(s, k, 'ArrowDown');
  for (let i = 0; i < 5; i++) s = key(s, k, 'ArrowRight');
  expect(store.saves).toHaveLength(0);
  s = key(s, k, 'Escape');
  expect(store.saves).toHaveLength(1);
  expect(store.saves[0][1]!.loadout.shoot).toBe(p.loadout.shoot);
});

test('spind: ohne änderung wird beim verlassen nicht gespeichert', () => {
  const { store, ctx, k, back } = setup('boxing');
  let s: Screen = new LockerScreen(ctx, back);
  s = key(s, k, 'ArrowDown');
  s = key(s, k, 'Escape');
  expect(store.saves).toHaveLength(0);
});

test('spind: mit allen submissions bleibt die liste über der fußzeile', () => {
  const { p, ctx, back } = setup('bjj');
  p.known = TECHNIQUES.map((t) => t.id);
  const s = new LockerScreen(ctx, back);
  expect(s.rows.length).toBe(LOCKER_SLOTS.length + 4 + 2);
  expect(s.listBottom).toBeLessThanOrEqual(672);
});

test('kampf zeigt die hinweisleiste als tasten mit wort', () => {
  const k = new FakeKeys();
  let s: Screen = new SelectScreen(STYLE_ORDER, () => new Marker('title'));
  s = key(s, k, 'Enter');
  s = key(s, k, 'Enter');
  expect(s.name).toBe('fight');
  s = step(s, k, 10);
  const fake = fakeCtx();
  s.draw(fake.ctx);
  expect(fake.texts).toContain('Clinch');
  expect(fake.texts).toContain('Takedown');
  expect(fake.texts).toContain('D');
});

test('harter treffer: schweißtropfen fliegen', () => {
  const s = new FightScreen(quickSetup('boxing', 'muaythai', 5));
  s.handleEvents([{ type: 'block', side: 0, strength: 1 }]);
  expect(s.sweatDrops).toBe(0);
  s.handleEvents([{ type: 'hit', side: 0, strength: 6, strike: 'punch' }]);
  expect(s.sweatDrops).toBeGreaterThan(0);
  const f = fakeCtx();
  s.draw(f.ctx);
  for (let i = 0; i < 40; i++) s.updateEffects();
  expect(s.sweatDrops).toBe(0);
});

test('treffer ab stärke 3: feiner schweißnebel, schwache treffer nicht', () => {
  const s = new FightScreen(quickSetup('boxing', 'muaythai', 5));
  s.handleEvents([{ type: 'hit', side: 0, strength: 2, strike: 'punch' }]);
  expect(s.mist).toBe(0);
  s.handleEvents([{ type: 'hit', side: 0, strength: 4, strike: 'punch' }]);
  expect(s.mist).toBeGreaterThan(0);
  for (let i = 0; i < 30; i++) s.updateEffects();
  expect(s.mist).toBe(0);
});

/** K.o. im Kampf, dann eine Sekunde weiter: wie viele Blitze gab es? */
function flashesAfterKo(kind: 'arena' | 'scene' | 'sparring'): number {
  const base = quickSetup('boxing', 'judo', 4);
  const f = new FightScreen(kind === 'scene' ? { ...base, mode: 'quick', scene: () => {} } : { ...base, mode: kind === 'sparring' ? 'sparring' : 'quick' });
  const k = new FakeKeys();
  step(f, k, 112);
  f.match.fighters[1].health = 0;
  // die K.o.-Zeitlupe verlangsamt auch die Blitze: 140 Bildschirm-Ticks reichen für das ganze Gewitter
  for (let i = 0; i < 140; i++) {
    f.tick(k.input);
    f.captureFigures();
  }
  return f.flashCount;
}

test('kampf: blitze in der arena, nicht vor einer szene und nicht im sparring', () => {
  expect(flashesAfterKo('arena')).toBeGreaterThanOrEqual(10);
  expect(flashesAfterKo('scene')).toBe(0);
  expect(flashesAfterKo('sparring')).toBe(0);
});

test('pause: eine fallende figur bleibt in der luft stehen', () => {
  const k = new FakeKeys();
  const s = new FightScreen(quickSetup('boxing', 'muaythai', 4));
  const tick = (n: number) => { for (let i = 0; i < n; i++) { s.tick(k.input); s.captureFigures(); } };
  // Intro abwarten, dann Seite 1 schwer benommen: Niederschlag
  for (let i = 0; i < 2000 && s.match.tick < 30; i++) tick(1);
  (s as unknown as { ai: { decide: () => unknown } }).ai.decide = () => ({ held: {}, pressed: {} });
  s.match.fighters[1].daze = 200;
  for (let i = 0; i < 200 && s.match.phase !== 'knockdown'; i++) tick(1);
  expect(s.match.phase).toBe('knockdown');
  tick(8);
  const shown = () => JSON.stringify((s as unknown as { history: { at(a: number): { pose: unknown; side: number }[] } }).history.at(1).map((f) => [f.side, f.pose]));
  k.press('Escape');
  tick(1);
  const before = shown();
  tick(30);
  expect(shown()).toBe(before);
});

test('treffer: funken entstehen dort, wo der zurückgeschobene körper gerade steht', () => {
  const s = new FightScreen(quickSetup('boxing', 'muaythai', 5));
  const inner = s as unknown as { anim: { knockback(side: number): number; kb: { x: number; v: number }[] }; fx: { flashes: { x: number }[] } };
  s.handleEvents([{ type: 'hit', side: 0, strength: 4, strike: 'punch' }]);
  const plain = inner.fx.flashes.at(-1)!.x;
  inner.anim.kb[1].x = 12;
  expect(inner.anim.knockback(1)).toBe(12);
  s.handleEvents([{ type: 'hit', side: 0, strength: 4, strike: 'punch' }]);
  expect(inner.fx.flashes.at(-1)!.x).toBeCloseTo(plain + 12, 6);
});

test('k.o.-wiederholung: der schweißnebel kommt mit', async () => {
  const { Fx } = await import('../src/render/fx');
  const { FigureHistory } = await import('../src/render/motion/blend');
  const { Trails } = await import('../src/render/motion/trail');
  const s = new FightScreen(quickSetup('boxing', 'muaythai', 5));
  const inner = s as unknown as { recorder: { impacts: { mist?: number }[] }; replay: unknown; stepReplay(): void };
  s.handleEvents([{ type: 'hit', side: 0, strength: 4, strike: 'punch' }]);
  const rec = inner.recorder.impacts.at(-1)!;
  expect(rec.mist).toBe(-s.match.fighters[1].facing);
  const fx = new Fx();
  inner.replay = { frames: [{ figs: [], looks: [{}, {}], impacts: [rec] }], t: 0, shown: -1, history: new FigureHistory(), trails: new Trails(), fx };
  inner.stepReplay();
  expect(fx.mistCount).toBeGreaterThan(0);
});

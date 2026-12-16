import { describe, expect, test } from 'vitest';
import { opponentStyle } from '../src/career/opponent';
import { ROSTER } from '../src/career/roster';
import { createTournament, entrantStyle, playerStyle } from '../src/modes/tournament';
import { survivalFoe } from '../src/modes/survival';
import { buildStyle, createProfile, defaultAppearance } from '../src/progress/profile';
import { repairProfile } from '../src/save/store';
import { createContext } from '../src/ui/context';
import type { CreateScreen } from '../src/ui/create';
import { versusSelect } from '../src/ui/modes';
import { FightScreen, SelectScreen, type Screen } from '../src/ui/screens';
import { TitleScreen } from '../src/ui/title';
import { fakeCtx } from './fakecanvas';
import { FakeKeys, Marker, MemoryStore, key, step } from './uikeys';

const texts = (s: Screen) => {
  const f = fakeCtx();
  s.draw(f.ctx);
  return f.texts.join(' | ');
};

describe('auswahl', () => {
  test('q/e/f gelten für die wählende seite und landen im kampf', () => {
    const k = new FakeKeys();
    let s: Screen = new SelectScreen(undefined, () => new Marker('title'));
    expect(texts(s)).toContain('MITTEL');
    s = key(s, k, 'KeyE');
    expect(texts(s)).toContain('SCHWER');
    s = key(s, k, 'KeyF');
    expect(texts(s)).toContain('KÄMPFERIN');
    s = key(s, k, 'Enter');
    // gegner: eigene wahl, startet bei mittel
    expect(texts(s)).toContain('MITTEL');
    s = key(s, k, 'KeyQ');
    expect(texts(s)).toContain('LEICHT');
    s = key(s, k, 'Enter');
    expect(s.name).toBe('fight');
    const f = s as FightScreen;
    expect(f.setup.p1.weightKg).toBe(88);
    expect(f.setup.p1.outfit.body).toBe('f');
    expect(f.setup.p2.weightKg).toBe(65);
    expect(f.setup.p2.outfit.body).toBeUndefined();
    expect(f.match.fighters[0].style.weightEdge).toBeCloseTo(0.15);
    // Revanche behält beides
    const r = f.rematch();
    expect(r.setup.p1.weightKg).toBe(88);
    expect(r.setup.p1.outfit.body).toBe('f');
    // zurück zur Auswahl: die Wahl bleibt
    const back = f.setup.onEnd!(f.match);
    expect(texts(back)).toContain('SCHWER');
    expect(texts(back)).toContain('KÄMPFERIN');
  });

  test('ohne tastatur: klasse und körper per antippen der klassenzeile', () => {
    const s = new SelectScreen(undefined, () => new Marker('title'));
    s.click(560, 134);
    expect(texts(s)).toContain('SCHWER');
    s.click(720, 134);
    expect(texts(s)).toContain('KÄMPFERIN');
    s.click(720, 134);
    expect(texts(s)).not.toContain('KÄMPFERIN');
  });

  test('zwei spieler: jede seite wählt ihre klasse', () => {
    const k = new FakeKeys();
    let s: Screen = versusSelect(() => new Marker('modes'), 'ring');
    s = key(s, k, 'KeyQ');
    s = key(s, k, 'Enter');
    s = key(s, k, 'KeyF');
    s = key(s, k, 'Enter');
    const f = s as FightScreen;
    expect(f.setup.versus).toBe(true);
    expect(f.setup.p1.weightKg).toBe(65);
    expect(f.setup.p2.outfit.body).toBe('f');
  });
});

describe('spielmodi', () => {
  test('turnier: gegner in deiner klasse, etwa die hälfte kämpferinnen', () => {
    const t = createTournament('boxing', 5, { cls: 'heavy', female: true });
    expect(playerStyle(t).weightKg).toBe(88);
    expect(playerStyle(t).outfit.body).toBe('f');
    let women = 0;
    for (let i = 1; i < 8; i++) {
      expect(entrantStyle(t, i, 0).weightKg).toBe(88);
      if (entrantStyle(t, i, 0).outfit.body === 'f') women++;
    }
    expect(women).toBeGreaterThanOrEqual(1);
    expect(women).toBeLessThanOrEqual(6);
    // ohne angabe: mittel, kämpfer
    expect(playerStyle(createTournament('boxing', 5)).weightKg).toBe(75);
    expect(playerStyle(createTournament('boxing', 5)).outfit.body).toBeUndefined();
  });

  test('überleben: mal kämpfer, mal kämpferin', () => {
    const seen = new Set<boolean>();
    for (let w = 0; w < 12; w++) seen.add(survivalFoe(w, 3).female);
    expect(seen.size).toBe(2);
  });
});

describe('eigener kämpfer', () => {
  const hub = () => new Marker('hub');

  test('anlegen: schritt körper nach dem stil, stilwechsel behält ihn, gespeichert', () => {
    const store = new MemoryStore();
    const ctx = createContext(store, [null, null, null]);
    const k = new FakeKeys();
    let s = key(key(new TitleScreen(ctx, hub), k, 'Enter'), k, 'Enter');
    k.type('Ada');
    s = key(step(s, k), k, 'Enter');
    expect((s as CreateScreen).step).toBe('style');
    s = key(s, k, 'Enter');
    expect((s as CreateScreen).step).toBe('body');
    expect(texts(s)).toContain('Kämpfer');
    s = key(s, k, 'ArrowRight');
    expect((s as CreateScreen).draft.appearance.body).toBe('f');
    expect(texts(s)).toContain('Kämpferin');
    // zurück zum Stil und wechseln: der Körper bleibt
    s = key(s, k, 'Escape');
    s = key(s, k, 'ArrowRight');
    expect((s as CreateScreen).draft.appearance.body).toBe('f');
    for (let i = 0; i < 8 && s.name === 'create'; i++) s = key(s, k, 'Enter');
    expect(s.name).toBe('lesson');
    const p = ctx.slots[0]!;
    expect(p.appearance.body).toBe('f');
    expect(buildStyle(p).outfit.body).toBe('f');
    expect(store.saves[0][1]?.appearance.body).toBe('f');
  });

  test('laden: alter stand ohne body ist ein kämpfer, mit f eine kämpferin, unsinn wird kämpfer', () => {
    const old = JSON.parse(JSON.stringify(createProfile('Alt', 'judo', defaultAppearance('judo'), 'x')));
    delete old.appearance.body;
    expect(repairProfile(old)!.appearance.body).toBe('m');
    expect(buildStyle(repairProfile(old)!).outfit.body).toBeUndefined();
    expect(repairProfile({ ...old, appearance: { ...old.appearance, body: 'f' } })!.appearance.body).toBe('f');
    expect(repairProfile({ ...old, appearance: { ...old.appearance, body: 42 } })!.appearance.body).toBe('m');
  });

  test('kader: moraes, demir, okafor und kapanadze sind kämpferinnen', () => {
    const women = ROSTER.filter((o) => o.appearance.body === 'f').map((o) => o.id).sort();
    expect(women).toEqual(['demir', 'kapanadze', 'moraes', 'okafor']);
    expect(opponentStyle(ROSTER.find((o) => o.id === 'moraes')!, 1).outfit.body).toBe('f');
    expect(opponentStyle(ROSTER.find((o) => o.id === 'vukov')!, 1).outfit.body).toBeUndefined();
  });
});

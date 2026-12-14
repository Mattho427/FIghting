import { RIVAL_ID, ROSTER } from '../src/career/roster';
import { PLAYER, placeOf } from '../src/career/state';
import { createProfile, defaultAppearance } from '../src/progress/profile';
import { DbStore, LocalStore, openStore, repairProfile } from '../src/save/store';
import type { DbNamespace, DocSnap } from '../src/save/claude';

class FakeStorage {
  map = new Map<string, string>();
  failWrites = false;
  getItem(k: string) { return this.map.get(k) ?? null; }
  setItem(k: string, v: string) { if (this.failWrites) throw new Error('QuotaExceededError'); this.map.set(k, v); }
  removeItem(k: string) { this.map.delete(k); }
}

class FakeDb implements DbNamespace {
  docs = new Map<string, Record<string, unknown>>();
  writes = 0;
  doc(path: string) {
    return {
      get: async (): Promise<DocSnap> => ({ exists: this.docs.has(path), data: () => this.docs.get(path), metadata: { fromCache: false } }),
      set: async (v: Record<string, unknown>) => { this.writes++; this.docs.set(path, v); },
      delete: async () => { this.docs.delete(path); },
    };
  }
}

const profile = () => createProfile('Max', 'boxing', defaultAppearance('boxing'), 'p1');

describe('spielstand', () => {
  test('lokal speichern und laden ergibt dasselbe profil', async () => {
    const st = new FakeStorage();
    const store = new LocalStore(st);
    await store.saveSlot(0, profile());
    expect(await new LocalStore(st).load()).toEqual([profile(), null, null]);
  });

  test('db-store schreibt ein dokument pro platz unter data/users/<id>', async () => {
    const db = new FakeDb();
    const store = new DbStore(db, 'u1', new LocalStore(new FakeStorage()));
    await store.saveSlot(1, profile());
    await store.saveSlot(1, profile());
    expect([...db.docs.keys()]).toEqual(['data/users/u1/slot1']);
    expect(db.writes).toBe(1);
    expect(await store.load()).toEqual([null, profile(), null]);
    await store.saveSlot(1, null);
    expect(db.docs.size).toBe(0);
  });

  test('db-store: hängt das lesen, gilt nach der zeitgrenze der stand im browser', async () => {
    const mirror = new LocalStore(new FakeStorage());
    await mirror.saveSlot(0, profile());
    const hanging: DbNamespace = {
      doc: () => ({ get: () => new Promise<DocSnap>(() => {}), set: async () => {}, delete: async () => {} }),
    };
    const store = new DbStore(hanging, 'u1', mirror, 50);
    const t0 = Date.now();
    expect(await store.load()).toEqual([profile(), null, null]);
    expect(Date.now() - t0).toBeLessThan(1000);
  }, 3000);

  test('openStore fällt nach zeitüberschreitung auf lokal zurück', async () => {
    const win = { claude: { use: () => new Promise<null>(() => {}) }, localStorage: new FakeStorage() };
    expect((await openStore(win as never, 50)).kind).toBe('local');
  });

  test('openStore nimmt lokal, wenn use("db") null liefert, und db, wenn alles da ist', async () => {
    const none = { claude: { use: async () => null }, localStorage: new FakeStorage() };
    expect((await openStore(none as never, 50)).kind).toBe('local');
    const db = new FakeDb();
    const user = { id: async () => 'u9' };
    const both = { claude: { use: async (n: string) => (n === 'db' ? db : user) }, localStorage: new FakeStorage() };
    expect((await openStore(both as never, 50)).kind).toBe('db');
    expect((await openStore({} as never, 50)).kind).toBe('local');
  });

  test('kaputter spielstand wird repariert, nicht gelöscht', async () => {
    const raw = { ...profile(), ranks: undefined, stats: { ...profile().stats, power: 300 }, known: ['boxing.j', 'xyz'] };
    const st = new FakeStorage();
    st.setItem('underground-fight.v1.slot0', JSON.stringify(raw));
    st.setItem('underground-fight.v1.slot2', 'kaputt{');
    const [a, , c] = await new LocalStore(st).load();
    expect(a!.stats.power).toBe(100);
    expect(a!.known).not.toContain('xyz');
    expect(a!.ranks.boxing!.rank).toBe(1);
    expect(c).toBeNull();
    expect(st.getItem('underground-fight.v1.slot2')).toBe('kaputt{');
    expect(repairProfile({ foo: 1 })).toBeNull();
  });

  test('speicherfehler (quota) bricht das spiel nicht ab', async () => {
    const st = new FakeStorage();
    st.failWrites = true;
    await expect(new LocalStore(st).saveSlot(0, profile())).resolves.toBeUndefined();
  });
});

describe('spielstand version 2 mit karriere', () => {
  test('alter spielstand (version 1) lädt mit frischer karriere auf platz 13, alles andere bleibt', () => {
    const old = JSON.parse(JSON.stringify(profile())) as Record<string, unknown>;
    old.version = 1;
    delete old.career;
    (old.stats as Record<string, number>).power = 77;
    const p = repairProfile(old)!;
    expect(p.version).toBe(2);
    expect(p.stats.power).toBe(77);
    expect(p.career.ladder).toHaveLength(13);
    expect(placeOf(p.career, PLAYER)).toBe(13);
    expect(p.career.day).toBe(0);
  });

  test('alter spielstand ohne fitness lädt mit muskeln 0; kaputte werte werden repariert', () => {
    const raw = JSON.parse(JSON.stringify(profile())) as Record<string, unknown>;
    (raw.career as Record<string, number>).day = 9;
    delete raw.fitness;
    expect(repairProfile(raw)!.fitness).toEqual({ muscle: 0, lastLiftDay: 9 });
    raw.fitness = { muscle: 150, lastLiftDay: 4 };
    expect(repairProfile(raw)!.fitness).toEqual({ muscle: 100, lastLiftDay: 4 });
    raw.fitness = { muscle: -3, lastLiftDay: 'x' };
    expect(repairProfile(raw)!.fitness).toEqual({ muscle: 0, lastLiftDay: 9 });
    raw.fitness = { muscle: 42.5, lastLiftDay: 30 };
    expect(repairProfile(raw)!.fitness).toEqual({ muscle: 42.5, lastLiftDay: 9 });
  });

  test('kaputte karriere wird repariert', () => {
    const raw = JSON.parse(JSON.stringify(profile())) as Record<string, unknown>;
    raw.career = {
      seed: 'x', day: -3, energy: -50, fame: 'abc', respect: 250, recovery: [50, 'x', 300],
      ladder: ['x', RIVAL_ID, RIVAL_ID],
      offers: [{ opponent: 'niemand', mainEvent: true, underdog: true, rival: false, rematch: false }],
      booked: { opponent: 'niemand' },
      met: { niemand: { wins: 1, losses: 0 }, vukov: { wins: 'a', losses: 2 } },
      blocks: { niemand: { untilDay: 3, units: 0 }, doyle: { untilDay: 20, units: 1 } },
      news: ['hallo', 5],
    };
    const c = repairProfile(raw)!.career;
    expect(c.ladder).toHaveLength(13);
    expect(new Set(c.ladder).size).toBe(13);
    expect(c.ladder.filter((id) => id === PLAYER)).toHaveLength(1);
    expect(c.ladder[0]).toBe(RIVAL_ID);
    for (const id of c.ladder) if (id !== PLAYER) expect(ROSTER.some((o) => o.id === id)).toBe(true);
    expect(c.offers).toEqual([]);
    expect(c.booked).toBeNull();
    expect(c.energy).toBe(0);
    expect(c.fame).toBe(0);
    expect(c.respect).toBe(100);
    expect(c.day).toBe(0);
    expect(c.recovery).toEqual([50, 100]);
    expect(c.met).toEqual({ vukov: { wins: 0, losses: 2 } });
    expect(c.blocks).toEqual({ doyle: { untilDay: 20, units: 1 } });
    expect(c.news).toEqual(['hallo']);
    expect(Number.isFinite(c.seed) && c.seed > 0).toBe(true);
  });

  test('karriere übersteht speichern und laden', async () => {
    const st = new FakeStorage();
    const store = new LocalStore(st);
    const p = profile();
    p.career.day = 9;
    p.career.fame = 22;
    p.career.booked = { opponent: 'doyle', mainEvent: false, underdog: true, rival: false, rematch: false, limit: 78 };
    p.career.ladder = [...p.career.ladder].reverse();
    await store.saveSlot(0, p);
    const [q] = await store.load();
    expect(q!.career).toEqual(p.career);
  });

  test('begonnener kampf übersteht neu laden', async () => {
    const st = new FakeStorage();
    const store = new LocalStore(st);
    const p = profile();
    p.career.booked = { opponent: 'doyle', mainEvent: false, underdog: true, rival: false, rematch: false, limit: 78, started: true };
    await store.saveSlot(0, p);
    const [q] = await store.load();
    expect(q!.career.booked?.started).toBe(true);
  });
});

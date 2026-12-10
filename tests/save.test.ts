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

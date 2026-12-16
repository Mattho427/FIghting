import { createCareer, hashSeed, repairCareer } from '../career/state';
import { repairWeight } from '../career/weight';
import { createProfile, defaultAppearance, fillLoadout } from '../progress/profile';
import { techniqueById, techniquesOf } from '../progress/techniques';
import type { Appearance, FighterProfile, SlotId } from '../progress/types';
import { STYLE_ORDER } from '../sim/styles';
import type { GymStyleId, StyleStats, SubFamily } from '../sim/types';
import type { ClaudeApi, DbNamespace, UserNamespace } from './claude';

export type SlotIndex = 0 | 1 | 2;
export const SLOT_COUNT = 3;

export interface SaveStore {
  readonly kind: 'db' | 'local';
  load(): Promise<(FighterProfile | null)[]>;
  saveSlot(i: SlotIndex, p: FighterProfile | null): Promise<void>;
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStyle = (v: unknown): v is GymStyleId => typeof v === 'string' && (STYLE_ORDER as string[]).includes(v);
const SLOTS: SlotId[] = ['j', 'k', 'l', 'downK', 'downL', 'clinchJ', 'clinchK', 'clinchL', 'shoot', 'clinchTakedown', 'pullGuard'];
const SUBS: SubFamily[] = ['armbar', 'triangle', 'kimura', 'rnc'];

/** Macht aus gespeicherten (evtl. alten oder kaputten) Daten ein gültiges Profil. null nur, wenn nichts Brauchbares da ist. */
export function repairProfile(raw: unknown): FighterProfile | null {
  if (!isObj(raw)) return null;
  const hasName = typeof raw.name === 'string' && raw.name.trim().length > 0;
  if (!hasName && !isStyle(raw.baseStyle)) return null;
  const base: GymStyleId = isStyle(raw.baseStyle) ? raw.baseStyle : 'boxing';
  const name = hasName ? String(raw.name).slice(0, 16) : 'Kämpfer';
  const id = typeof raw.id === 'string' ? raw.id : `p${name}`;
  const appearance: Appearance = { ...defaultAppearance(base) };
  if (isObj(raw.appearance)) {
    for (const [k, v] of Object.entries(raw.appearance)) {
      if (k in appearance || k === 'belt' || k === 'armbands') (appearance as unknown as Record<string, unknown>)[k] = v;
    }
  }
  if (appearance.body !== 'f') appearance.body = 'm';
  const p = createProfile(name, base, appearance, id);
  if (isObj(raw.stats)) {
    for (const k of Object.keys(p.stats) as (keyof StyleStats)[]) {
      const v = raw.stats[k];
      if (typeof v === 'number' && Number.isFinite(v)) p.stats[k] = Math.max(0, Math.min(100, v));
    }
  }
  if (isObj(raw.ranks)) {
    for (const [k, v] of Object.entries(raw.ranks)) {
      if (!isStyle(k) || !isObj(v)) continue;
      const rank = typeof v.rank === 'number' ? Math.max(0, Math.min(5, Math.floor(v.rank))) : 0;
      const xp = typeof v.xp === 'number' && v.xp >= 0 ? v.xp : 0;
      p.ranks[k] = { rank: k === base ? Math.max(1, rank) : rank, xp };
    }
  }
  const known = new Set(p.known);
  if (Array.isArray(raw.known)) for (const t of raw.known) if (typeof t === 'string' && techniqueById(t)) known.add(t);
  for (const [k, v] of Object.entries(p.ranks)) if (v && v.rank > 0) techniquesOf(k as GymStyleId, v.rank).forEach((t) => known.add(t.id));
  p.known = [...known];
  if (isObj(raw.loadout)) {
    for (const s of SLOTS) {
      const v = raw.loadout[s];
      if (v === null || (typeof v === 'string' && techniqueById(v))) p.loadout[s] = v as string | null;
    }
  }
  fillLoadout(p, p.known.map((t) => techniqueById(t)!).filter((t) => t.slot !== 'sub'));
  if (Array.isArray(raw.subs)) p.subs = raw.subs.filter((s): s is SubFamily => SUBS.includes(s as SubFamily));
  p.career = raw.version === 1 ? createCareer(hashSeed(id)) : repairCareer(raw.career, hashSeed(id));
  const fit = isObj(raw.fitness) ? raw.fitness : {};
  const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  p.fitness = {
    muscle: num(fit.muscle) ? Math.max(0, Math.min(100, fit.muscle)) : 0,
    lastLiftDay: num(fit.lastLiftDay) && fit.lastLiftDay >= 0 && fit.lastLiftDay <= p.career.day ? Math.floor(fit.lastLiftDay) : p.career.day,
  };
  repairWeight(p);
  if (isObj(raw.quickUsed)) {
    p.quickUsed = {};
    for (const [k, v] of Object.entries(raw.quickUsed)) if (isStyle(k) && v === true) p.quickUsed[k] = true;
  }
  return p;
}

function parse(json: string | null | undefined): FighterProfile | null {
  if (!json) return null;
  try {
    return repairProfile(JSON.parse(json));
  } catch {
    return null;
  }
}

export class LocalStore implements SaveStore {
  readonly kind = 'local' as const;
  constructor(private storage: StorageLike | null) {}

  static key(i: number): string {
    return `underground-fight.v1.slot${i}`;
  }

  async load(): Promise<(FighterProfile | null)[]> {
    return Array.from({ length: SLOT_COUNT }, (_, i) => {
      try {
        return parse(this.storage?.getItem(LocalStore.key(i)));
      } catch {
        return null;
      }
    });
  }

  async saveSlot(i: SlotIndex, p: FighterProfile | null): Promise<void> {
    try {
      if (p) this.storage?.setItem(LocalStore.key(i), JSON.stringify(p));
      else this.storage?.removeItem(LocalStore.key(i));
    } catch {
      // Speicher voll oder gesperrt: Spiel läuft weiter
    }
  }
}

/** Privat pro Person in der Datenbank der Artefakt-Seite, ein Dokument pro Platz; lokal wird mitgeschrieben. */
export class DbStore implements SaveStore {
  readonly kind = 'db' as const;
  private last: (string | null | undefined)[] = [undefined, undefined, undefined];
  private queue: Promise<unknown>[] = [Promise.resolve(), Promise.resolve(), Promise.resolve()];

  /** timeoutMs: so lange darf das Lesen eines Platzes dauern, danach gilt der Stand im Browser. */
  constructor(private db: DbNamespace, private userId: string, private mirror: LocalStore, private timeoutMs = 10000) {}

  private path(i: number): string {
    return `data/users/${this.userId}/slot${i}`;
  }

  async load(): Promise<(FighterProfile | null)[]> {
    const local = await this.mirror.load();
    // Alle Plätze zugleich lesen; was nicht rechtzeitig (oder mit Fehler) antwortet, kommt aus dem Browser.
    return Promise.all(Array.from({ length: SLOT_COUNT }, async (_, i) => {
      const snap = await withTimeout(Promise.resolve().then(() => this.db.doc(this.path(i)).get()), this.timeoutMs);
      if (!snap) return local[i];
      const json = snap.exists ? snap.data()?.json : undefined;
      if (typeof json === 'string') {
        this.last[i] = json;
        return parse(json);
      }
      return snap.metadata?.fromCache ? local[i] : null;
    }));
  }

  saveSlot(i: SlotIndex, p: FighterProfile | null): Promise<void> {
    const json = p ? JSON.stringify(p) : null;
    const run = this.queue[i].then(async () => {
      await this.mirror.saveSlot(i, p);
      if (this.last[i] === json) return;
      try {
        if (json) await this.db.doc(this.path(i)).set({ json, savedAt: Date.now() });
        else await this.db.doc(this.path(i)).delete();
        this.last[i] = json;
      } catch {
        // abgelehnt oder offline: lokal ist gesichert
      }
    });
    this.queue[i] = run;
    return run;
  }
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(null), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, () => { clearTimeout(t); resolve(null); });
  });
}

/** Wählt den Speicher: Datenbank, wenn die Seite sie bekommt, sonst den Browser. */
export async function openStore(
  win: { claude?: ClaudeApi; localStorage?: StorageLike } = window as never, timeoutMs = 10000,
): Promise<SaveStore> {
  let storage: StorageLike | null = null;
  try {
    storage = win.localStorage ?? null;
  } catch {
    storage = null;
  }
  const local = new LocalStore(storage);
  const api = win.claude;
  if (!api || typeof api.use !== 'function') return local;
  const got = await withTimeout(Promise.all([api.use('db'), api.use('user')]), timeoutMs);
  if (!got) return local;
  const [db, user] = got as [DbNamespace | null, UserNamespace | null];
  if (!db || !user || typeof db.doc !== 'function' || typeof user.id !== 'function') return local;
  const id = await withTimeout(user.id(), timeoutMs);
  return id ? new DbStore(db, id, local) : local;
}

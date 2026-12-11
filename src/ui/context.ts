import { readKey, writeKey, type KeyValue } from '../core/kv';
import type { FighterProfile } from '../progress/types';
import type { SaveStore, SlotIndex } from '../save/store';
import type { Screen } from './screens';

/** Gemeinsamer Zustand der Karriere-Bildschirme. */
export interface GameContext {
  store: SaveStore;
  slots: (FighterProfile | null)[];
  /** Platz des gewählten Kämpfers. */
  active: number | null;
  /** Speichert den gewählten Kämpfer (nur nach abgeschlossenen Einheiten aufrufen). */
  save(): Promise<void>;
  /** Spielstand wird noch geladen („Mein Kämpfer“ wartet). */
  loading: boolean;
  /** Einmaliger Hinweis für die Platzwahl (z. B. Spielstand nur in diesem Browser); wird beim Anzeigen verbraucht. */
  notice: string | null;
  /** Browser-Speicher für „Hinweis schon gesehen“ (null: merkt sich nichts). */
  memory: KeyValue | null;
}

const NOTICE_SEEN = 'underground-fight.notice-seen';

export const LOCAL_NOTICE = 'Dein Spielstand liegt nur in diesem Browser – in einem anderen Browser oder nach dem Löschen der Website-Daten fängst du neu an.';

/** Bildschirm, in den man mit einem gewählten Kämpfer kommt (das Viertel). */
export type Enter = (ctx: GameContext) => Screen;

export function createContext(store: SaveStore, slots: (FighterProfile | null)[], memory: KeyValue | null = null): GameContext {
  const ctx: GameContext = {
    memory,
    store,
    slots,
    active: null,
    loading: false,
    notice: null,
    save: async () => {
      if (ctx.active === null) return;
      await ctx.store.saveSlot(ctx.active as SlotIndex, ctx.slots[ctx.active]);
    },
  };
  return ctx;
}

/** Öffnet den Speicher im Hintergrund und lädt die Plätze; bis dahin ist ctx.loading gesetzt. Fehler lassen leere Plätze. */
export async function loadInto(ctx: GameContext, opening: Promise<SaveStore>): Promise<void> {
  ctx.loading = true;
  try {
    const store = await opening;
    const slots = await store.load();
    ctx.store = store;
    ctx.slots = slots;
    ctx.notice = store.kind === 'local' && readKey(ctx.memory, NOTICE_SEEN) !== '1' ? LOCAL_NOTICE : null;
  } catch {
    ctx.notice = null;
  } finally {
    ctx.loading = false;
  }
}

/** Den Hinweis abholen (er erscheint nur einmal, auch über das Neuladen hinweg). */
export function takeNotice(ctx: GameContext): string | null {
  const n = ctx.notice;
  ctx.notice = null;
  if (n) writeKey(ctx.memory, NOTICE_SEEN, '1');
  return n;
}

/** Der gewählte Kämpfer (wirft, wenn keiner gewählt ist). */
export function activeProfile(ctx: GameContext): FighterProfile {
  const p = ctx.active === null ? null : ctx.slots[ctx.active];
  if (!p) throw new Error('Kein Kämpfer gewählt');
  return p;
}

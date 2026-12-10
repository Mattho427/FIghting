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
}

/** Bildschirm, in den man mit einem gewählten Kämpfer kommt (das Viertel). */
export type Enter = (ctx: GameContext) => Screen;

export function createContext(store: SaveStore, slots: (FighterProfile | null)[]): GameContext {
  const ctx: GameContext = {
    store,
    slots,
    active: null,
    save: async () => {
      if (ctx.active === null) return;
      await ctx.store.saveSlot(ctx.active as SlotIndex, ctx.slots[ctx.active]);
    },
  };
  return ctx;
}

/** Der gewählte Kämpfer (wirft, wenn keiner gewählt ist). */
export function activeProfile(ctx: GameContext): FighterProfile {
  const p = ctx.active === null ? null : ctx.slots[ctx.active];
  if (!p) throw new Error('Kein Kämpfer gewählt');
  return p;
}

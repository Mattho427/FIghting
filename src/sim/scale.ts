import type { StyleDef, StyleStats } from './types';

/** Stil mit allen Werten × factor (gerundet, mindestens 1), z. B. für schwächere Gegner. */
export function scaleStyle(s: StyleDef, factor: number): StyleDef {
  const stats = { ...s.stats };
  for (const k of Object.keys(stats) as (keyof StyleStats)[]) stats[k] = Math.max(1, Math.round(stats[k] * factor));
  return { ...s, stats };
}

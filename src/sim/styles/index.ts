import type { StyleDef, StyleId } from '../types';
import { bjj } from './bjj';
import { boxing } from './boxing';

export const STYLES: Partial<Record<StyleId, StyleDef>> & Record<'boxing' | 'bjj', StyleDef> = { boxing, bjj };

export const STYLE_ORDER: StyleId[] = (['boxing', 'kickboxing', 'muaythai', 'wrestling', 'judo', 'bjj', 'karate'] as StyleId[])
  .filter((id) => STYLES[id]);

export function getStyle(id: StyleId): StyleDef {
  const s = STYLES[id];
  if (!s) throw new Error(`Unbekannter Stil: ${id}`);
  return s;
}

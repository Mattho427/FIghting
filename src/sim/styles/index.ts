import type { StyleDef, StyleId } from '../types';
import { bjj } from './bjj';
import { boxing } from './boxing';
import { judo } from './judo';
import { karate } from './karate';
import { kickboxing } from './kickboxing';
import { muaythai } from './muaythai';
import { wrestling } from './wrestling';

export const STYLES: Record<StyleId, StyleDef> = { boxing, kickboxing, muaythai, wrestling, judo, bjj, karate };

export const STYLE_ORDER: StyleId[] = ['boxing', 'kickboxing', 'muaythai', 'wrestling', 'judo', 'bjj', 'karate'];

export function getStyle(id: StyleId): StyleDef {
  const s = STYLES[id];
  if (!s) throw new Error(`Unbekannter Stil: ${id}`);
  return s;
}

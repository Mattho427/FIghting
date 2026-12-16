import type { GymStyleId, StyleDef, StyleId } from '../types';
import { bjj } from './bjj';
import { capoeira } from './capoeira';
import { kungfu } from './kungfu';
import { sambo } from './sambo';
import { taekwondo } from './taekwondo';
import { boxing } from './boxing';
import { judo } from './judo';
import { karate } from './karate';
import { kickboxing } from './kickboxing';
import { muaythai } from './muaythai';
import { wrestling } from './wrestling';

export const STYLES: Record<StyleId, StyleDef> = { boxing, kickboxing, muaythai, wrestling, judo, bjj, karate, capoeira, taekwondo, sambo, kungfu };

/** Die sieben Stile mit Gym in der Stadt (eigener Kämpfer, Ränge, Trainer). */
export const STYLE_ORDER: GymStyleId[] = ['boxing', 'kickboxing', 'muaythai', 'wrestling', 'judo', 'bjj', 'karate'];

/** Alle Stile, die man im Schnellkampf und im Underground wählen kann. */
export const FIGHT_STYLES: StyleId[] = [...STYLE_ORDER, 'capoeira', 'taekwondo', 'sambo', 'kungfu'];

export function getStyle(id: StyleId): StyleDef {
  const s = STYLES[id];
  if (!s) throw new Error(`Unbekannter Stil: ${id}`);
  return s;
}

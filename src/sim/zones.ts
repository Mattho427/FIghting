import type { Fighter, MoveDef } from './types';

/** Wohin ein Schlag geht: aus seiner Höhe. */
export type Zone = 'head' | 'body' | 'leg';

/** Ab diesem Beinschaden knickt das Bein beim nächsten sauberen Lowkick weg. */
export const LEG_BUCKLE = 85;
/** Ab diesem Körperschaden kann ein harter Körpertreffer verzögert umwerfen. */
export const LIVER_MIN = 60;
/** Ticks zwischen Lebertreffer und Zusammensacken. */
export const LIVER_DELAY = 20;
/** So viel Bein- und Körperschaden erholt sich in jeder Rundenpause. */
export const ZONE_RECOVERY = 8;

export function zoneOf(move: MoveDef): Zone {
  return move.height === 'high' ? 'head' : move.height === 'mid' ? 'body' : 'leg';
}

/** Schläge, die auch ganz nah voll wirken (Bogen von der Seite, von unten, Knie, Ellbogen). */
const CLOSE_ANIMS = new Set(['hook', 'bodyHook', 'uppercut', 'overhand', 'clinchPunch', 'clinchUppercut']);

export function closeRange(move: MoveDef): boolean {
  return move.kind === 'knee' || move.kind === 'elbow' || CLOSE_ANIMS.has(move.anim);
}

/** Wirkung je nach Abstand: mit der Spitze gestreift 0.65, gerade Schläge zu nah gestaucht 0.7, sonst voll. */
export function reachFactor(move: MoveDef, dist: number): number {
  const k = dist / move.reach;
  if (k > 0.9) return 0.65;
  if (k < 0.35 && !closeRange(move)) return 0.7;
  return 1;
}

/** Höchste erreichbare Ausdauer: Körpertreffer nehmen bis zu 35 weg. */
export function maxStamina(f: Fighter): number {
  return 100 - 0.35 * f.body;
}

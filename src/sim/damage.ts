import { BLOCK_DAMAGE, BLOCK_DAZE, COUNTER_MULT, HEALTH_DAMAGE_SCALE } from './constants';
import { addPoints } from './scoring';
import type { Match, MoveDef, Side } from './types';

export interface HitOptions {
  blocked: boolean;
  counter: boolean;
  /** Getroffener duckt sich in einen Kick oder ein Knie. */
  ducking?: boolean;
}

/** Wendet Schaden, Benommenheit und Punkte an. Betäubung setzt der Aufrufer. */
export function applyHit(m: Match, attacker: Side, move: MoveDef, mult: number, o: HitOptions): number {
  const def = m.fighters[1 - attacker];
  let dmg = move.damage * mult * HEALTH_DAMAGE_SCALE * m.config.damageScale;
  let daze = move.daze * mult;
  if (o.counter) {
    dmg *= COUNTER_MULT;
    daze *= COUNTER_MULT;
  }
  if (o.ducking && (move.kind === 'knee' || move.kind === 'kick')) daze *= 1.5;
  if (o.blocked) {
    dmg *= BLOCK_DAMAGE;
    daze *= BLOCK_DAZE;
  }
  def.health = Math.max(0, def.health - dmg);
  def.daze = Math.min(100, def.daze + daze);
  if (!o.blocked) addPoints(m, attacker, move.damage <= 6 ? 1 : 2);
  m.events.push({
    type: o.blocked ? 'block' : o.counter ? 'counter' : 'hit',
    side: attacker,
    x: def.x,
    strength: dmg,
    strike: move.kind,
    text: o.counter && !o.blocked ? 'KONTER!' : undefined,
  });
  return dmg;
}

import { random } from '../core/rng';
import { BLOCK_DAMAGE, BLOCK_DAZE, COUNTER_MULT, HEALTH_DAMAGE_SCALE, KNOCKDOWN_DAZE } from './constants';
import { addPoints } from './scoring';
import { armBlock, droop, windHit } from './fatigue';
import { countLanded } from './tally';
import type { Fighter, Match, MoveDef, Side } from './types';
import { LEG_BUCKLE, LIVER_DELAY, LIVER_MIN, reachFactor, zoneOf } from './zones';

export interface HitOptions {
  blocked: boolean;
  counter: boolean;
  /** Getroffener duckt sich in einen Kick oder ein Knie. */
  ducking?: boolean;
  /** Abstand der Körpermitten (nur Schläge im Stand): Spitze streift, zu nah gestaucht. */
  dist?: number;
  /** Getroffener steht mit dem Rücken in den Seilen: kein Raum, den Schlag abzufedern. */
  ropes?: boolean;
}

/** Faktoren auf den Zonenwert je Zone. */
const ZONE_RATE = { leg: 1.4, body: 1.5, head: 0.8 } as const;
/** Geblockte Treffer zählen für die Zonen nur zu diesem Teil. */
const BLOCK_ZONE = 0.3;

/** Wendet Schaden, Benommenheit, Zonen und Punkte an. Betäubung setzt der Aufrufer. */
export function applyHit(m: Match, attacker: Side, move: MoveDef, mult: number, o: HitOptions): number {
  const def = m.fighters[1 - attacker];
  const zone = zoneOf(move);
  const reach = o.dist === undefined ? 1 : reachFactor(move, o.dist);
  const glancing = reach === 0.65;
  mult *= reach;
  let dmg = move.damage * mult * HEALTH_DAMAGE_SCALE * m.config.damageScale;
  let daze = move.daze * mult;
  if (o.counter) {
    dmg *= COUNTER_MULT;
    daze *= COUNTER_MULT;
  }
  if (o.ducking && (move.kind === 'knee' || move.kind === 'kick')) daze *= 1.5;
  if (o.ropes) dmg *= 1.1;
  // Geschwollen wird man von Kopftreffern stärker benommen (Schwellung vor diesem Treffer)
  if (zone === 'head') daze *= 1 + 0.003 * def.swell;
  // ausgezehrt vom Gewichtmachen: schwächeres Kinn
  daze *= (1 + 0.35 * (def.style.drained ?? 0)) * (1 + 0.6 * (def.style.concussion ?? 0));
  if (o.blocked) {
    // hängt die Deckung (schwere Arme, keine Luft), kommen Kopftreffer durch
    const d = zone === 'head' ? droop(def) : 0;
    dmg *= BLOCK_DAMAGE + 0.25 * d;
    daze *= BLOCK_DAZE + 0.3 * d;
    armBlock(def, move);
  } else {
    countLanded(m, attacker, zone);
    if (zone === 'body') windHit(m, attacker, def, move, mult);
  }
  def.health = Math.max(0, def.health - dmg);
  def.daze = Math.min(100, def.daze + daze);
  // Spuren in der Zone
  const w = move.damage * mult * m.config.damageScale * (o.blocked ? BLOCK_ZONE : 1);
  const key = zone === 'leg' ? 'leg' : zone === 'body' ? 'body' : 'swell';
  def[key] = Math.min(100, def[key] + ZONE_RATE[zone] * w);
  if (!o.blocked) {
    addPoints(m, attacker, move.damage <= 6 ? 1 : 2);
    if (m.phase === 'distance' || m.phase === 'clinch') {
      const landed = m.rounds[Math.min(m.round, m.rounds.length) - 1].landed[attacker];
      landed[move.id] = (landed[move.id] ?? 0) + 1;
    }
    if (zone === 'head' && m.config.damageScale >= 1) cutCheck(m, def, move);
  }
  m.events.push({
    type: o.blocked ? 'block' : o.counter ? 'counter' : 'hit',
    side: attacker,
    x: def.x,
    strength: dmg,
    strike: move.kind,
    text: o.counter && !o.blocked ? 'KONTER!' : glancing && !o.blocked ? 'GESTREIFT' : undefined,
    glancing: glancing && !o.blocked ? true : undefined,
  });
  if (!o.blocked && move.damage >= 8) {
    if (zone === 'leg' && def.leg >= LEG_BUCKLE && m.phase === 'distance') {
      def.daze = KNOCKDOWN_DAZE;
      m.events.push({ type: 'legBuckle', side: attacker, x: def.x, text: 'BEIN KNICKT WEG!' });
    }
    if (zone === 'body' && def.body >= LIVER_MIN && def.liverAt < 0 && random(m.rng) < (def.body - 40) / 100) {
      def.liverAt = m.tick + LIVER_DELAY;
    }
  }
  return dmg;
}

/** Cuts: ein offener wächst mit jedem sauberen Kopftreffer, ein neuer braucht Schwellung und Wucht. */
function cutCheck(m: Match, def: Fighter, move: MoveDef): void {
  if (def.cut > 0) {
    def.cut = Math.min(100, def.cut + move.damage * 0.8);
    return;
  }
  const elbow = move.kind === 'elbow';
  if (def.swell < 30 || (move.damage < 9 && !elbow)) return;
  if (random(m.rng) < ((def.swell - 20) / 600) * (elbow ? 2 : 1)) {
    def.cut = 20;
    m.events.push({ type: 'cut', side: (1 - def.side) as Side, x: def.x, text: 'CUT!' });
  }
}

/** Löst fällige Lebertreffer aus: nur im Stand, sonst verfallen sie. */
export function tickDelayed(m: Match): void {
  for (const f of m.fighters) {
    if (f.liverAt < 0 || m.tick < f.liverAt) continue;
    f.liverAt = -1;
    if (m.phase !== 'distance') continue;
    f.daze = KNOCKDOWN_DAZE;
    m.events.push({ type: 'liverShot', side: (1 - f.side) as Side, x: f.x, text: 'LEBERTREFFER!' });
  }
}

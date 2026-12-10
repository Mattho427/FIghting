import { emptyButtons, makeIntent, type Buttons, type Intent } from '../core/input';
import { random, type Rng } from '../core/rng';
import { ARENA_LEFT, ARENA_RIGHT } from '../sim/constants';
import { setAction } from '../sim/fighter';
import { createMatchFromDefs, stepMatch } from '../sim/match';
import type { Fighter, FighterAction, Match, MatchEvent, MoveDef, StyleDef } from '../sim/types';
import { stars, type Drill, type DrillCall, type DrillId, type DrillResult, type PressKey, type TrainerLines } from './types';

/** Schadensfaktor in Übungen: Training, kein Kampf. */
export const DRILL_DAMAGE = 0.3;
/** Begrüßung, bevor die erste Ansage kommt. */
export const INTRO_TICKS = 90;
export const LINE_TICKS = 100;

const ATTACK_KEYS: PressKey[] = ['light', 'heavy', 'kick', 'grab'];

/** Erzeugt Eingaben mit echten Flanken (wie Tastatur und KI) für den Partner. */
export class Puppet {
  private prev = emptyButtons();

  intent(hold: Partial<Buttons> = {}, press: (keyof Buttons)[] = []): Intent {
    const now = { ...emptyButtons(), ...hold };
    for (const k of press) if (!this.prev[k]) now[k] = true;
    const i = makeIntent(this.prev, now);
    this.prev = now;
    return i;
  }
}

/** Taste (und ↓) für einen Schlag aus dem Moveset, oder null, wenn er nicht dazugehört. */
export function keyForMove(f: Fighter, move: MoveDef): { key: PressKey; down: boolean } | null {
  const mv = f.style.moves;
  if (move === mv.j) return { key: 'light', down: false };
  if (move === mv.k) return { key: 'heavy', down: false };
  if (move === mv.l) return { key: 'kick', down: false };
  if (move === mv.downK) return { key: 'heavy', down: true };
  if (move === mv.downL) return { key: 'kick', down: true };
  return null;
}

/** Alle Schläge auf Distanz, die der Kämpfer hat (J, K, L, ↓K, ↓L). */
export function distanceMoves(f: Fighter): MoveDef[] {
  const mv = f.style.moves;
  return [mv.j, mv.k, mv.l, mv.downK, mv.downL].filter((m): m is MoveDef => m !== null);
}

export function isPlayerHit(e: MatchEvent, side: 0 | 1): boolean {
  return e.side === side && (e.type === 'hit' || e.type === 'counter' || e.type === 'block');
}

/**
 * Gemeinsamer Rahmen jeder Übung: eine echte Kampf-Simulation mit Sonderregeln.
 * Spieler ist Seite 0, Trainer/Partner Seite 1 (per Skript gesteuert).
 * Niemand wird ausgeknockt, niemandem geht die Puste aus, die Runde endet nie von selbst.
 */
export abstract class DrillBase implements Drill {
  readonly match: Match;
  tick = 0;
  done = false;
  call: DrillCall | null = null;
  trainerLine: string | null = null;
  hits = 0;
  misses = 0;
  extras = 0;
  protected readonly rng: Rng;
  protected readonly partnerKeys = new Puppet();
  /** Tasten, die in dieser Übung nichts tun (und als Extra zählen). */
  protected stripped: PressKey[] = ['grab'];
  protected abstract readonly maxTicks: number;
  private lineUntil = 0;

  constructor(
    readonly id: DrillId,
    player: StyleDef,
    partner: StyleDef,
    seed: number,
    protected readonly lines: TrainerLines,
    gap: number,
  ) {
    this.match = createMatchFromDefs(player, partner, seed, { rounds: 1, roundTicks: 1e9, damageScale: DRILL_DAMAGE });
    this.rng = { seed: (seed ^ 0x5bd1e995) >>> 0 || 1 };
    const mid = (ARENA_LEFT + ARENA_RIGHT) / 2;
    this.match.fighters[0].x = Math.round(mid - gap / 2);
    this.match.fighters[1].x = Math.round(mid + gap / 2);
    this.say(lines.greet, INTRO_TICKS);
  }

  get me(): Fighter {
    return this.match.fighters[0];
  }

  get partner(): Fighter {
    return this.match.fighters[1];
  }

  get dist(): number {
    return Math.abs(this.partner.x - this.me.x);
  }

  step(i: Intent): void {
    if (this.done) return;
    this.tick++;
    const pi = this.filter(i);
    const prev = this.me.action;
    stepMatch(this.match, [pi, this.partnerIntent()]);
    this.update(pi, prev, this.match.events);
    this.keepSafe();
    if (this.trainerLine !== null && this.tick >= this.lineUntil) this.trainerLine = null;
    if (!this.done && this.tick >= this.maxTicks) this.finish();
  }

  result(): DrillResult {
    const q = Math.min(1, Math.max(0, this.quality()));
    return { quality: q, stars: stars(q), hits: this.hits, misses: this.misses, extras: this.extras };
  }

  protected abstract partnerIntent(): Intent;
  protected abstract update(pi: Intent, prevAction: FighterAction, events: MatchEvent[]): void;
  protected abstract quality(): number;

  protected finish(): void {
    this.done = true;
    this.call = null;
  }

  protected r(): number {
    return random(this.rng);
  }

  protected pick<T>(list: T[]): T {
    return list[Math.floor(this.r() * list.length)];
  }

  protected say(list: string[] | string, ticks = LINE_TICKS): void {
    const text = typeof list === 'string' ? list : list.length ? this.pick(list) : null;
    if (!text) return;
    this.trainerLine = text;
    this.lineUntil = this.tick + ticks;
  }

  /** Lob mit 50 %, Kritik mit 70 % Wahrscheinlichkeit, damit der Trainer nicht nur redet. */
  protected react(good: boolean): void {
    if (this.r() < (good ? 0.5 : 0.7)) this.say(good ? this.lines.praise : this.lines.scold);
  }

  /** Anzahl gedrückter Angriffstasten in diesem Tick. */
  protected attackPresses(i: Intent): number {
    let n = 0;
    for (const k of ATTACK_KEYS) if (i.pressed[k]) n++;
    return n;
  }

  /** Hat der Spieler in diesem Tick einen neuen Schlag begonnen? */
  protected startedStrike(prev: FighterAction): MoveDef | null {
    const a = this.me.action;
    return a !== prev && a.kind === 'strike' ? a.move : null;
  }

  private filter(i: Intent): Intent {
    let hit = false;
    for (const k of this.stripped) if (i.pressed[k] || i.held[k]) hit = true;
    if (!hit) return i;
    const held = { ...i.held };
    const pressed = { ...i.pressed };
    for (const k of this.stripped) {
      if (pressed[k]) this.extras++;
      held[k] = false;
      pressed[k] = false;
    }
    return { held, pressed };
  }

  /** Niemand geht k. o., niemand wird müde, der Kampf bleibt im Stand. */
  protected keepSafe(): void {
    const m = this.match;
    for (const f of m.fighters) {
      f.health = Math.max(f.health, 30);
      f.daze = Math.min(f.daze, 10);
    }
    this.me.stamina = Math.max(this.me.stamina, 40);
    this.partner.stamina = 100;
    if (m.phase !== 'distance') this.resetToDistance();
  }

  protected resetToDistance(): void {
    const m = this.match;
    m.phase = 'distance';
    m.clinch = null;
    m.ground = null;
    m.submission = null;
    m.knockdown = null;
    m.result = null;
    for (const f of m.fighters) setAction(f, { kind: 'idle' });
  }
}

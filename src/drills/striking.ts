import type { Buttons, Intent } from '../core/input';
import { ARENA_LEFT, ARENA_RIGHT } from '../sim/constants';
import { frames } from '../sim/fighter';
import { isActionable } from '../sim/standup';
import type { FighterAction, MatchEvent, MoveDef, StyleDef } from '../sim/types';
import { DrillBase, INTRO_TICKS, distanceMoves, isPlayerHit, keyForMove, type DrillFactory } from './base';
import type { DrillId, PressKey, TrainerLines } from './types';

// ---------------------------------------------------------------- Pratzen

/** Abstand, in dem der Trainer die Pratzen hält: jeder Schlag auf Distanz erreicht ihn. */
const PAD_DIST = 62;
const BEAT = 30;
const WINDOW = 8;
/** Vorlauf von der Ansage der Kombination bis zum ersten Schlag. */
const COMBO_LEAD = 60;
const COMBO_PAUSE = 60;
const COMBOS = 8;

type PadVariant = 'pads' | 'kickPads' | 'thaiPads';

interface PadKey {
  key: PressKey;
  down: boolean;
  move: MoveDef;
  label: string;
}

function isHand(m: MoveDef): boolean {
  return m.kind === 'punch' || m.kind === 'elbow';
}

/**
 * Pratzen (Boxen), Hand-Fuß-Pratzen (Kickboxen) und Thai-Pads (Muay Thai).
 * Der Trainer sagt eine Kombination an, dann kommt jeder Schlag im Takt als Ansage.
 * Wertung: (Treffer − 0.5 × Extras) / Ansagen.
 */
class PadsDrill extends DrillBase {
  protected readonly maxTicks: number;
  private readonly combos: PadKey[][];
  private readonly total: number;
  private ci = 0;
  private si = 0;
  /** Mitte des aktuellen Fensters. */
  private beatAt = 0;
  private announceAt = INTRO_TICKS;
  private comboEndAt = -1;
  private comboOk = true;
  private pendingContact = false;

  constructor(id: PadVariant, player: StyleDef, partner: StyleDef, seed: number, lines: TrainerLines) {
    super(id, player, partner, seed, lines, PAD_DIST + 20);
    this.combos = this.makeCombos(id);
    this.total = this.combos.reduce((n, c) => n + c.length, 0);
    this.maxTicks = INTRO_TICKS + COMBOS * 420;
  }

  private padKeys(): PadKey[] {
    const mv = this.me.style.moves;
    const out: PadKey[] = [];
    const add = (key: PressKey, down: boolean, move: MoveDef | null, label: string) => {
      if (move) out.push({ key, down, move, label });
    };
    add('light', false, mv.j, 'J');
    add('heavy', false, mv.k, 'K');
    add('kick', false, mv.l, 'L');
    add('heavy', true, mv.downK, 'S + K');
    add('kick', true, mv.downL, 'S + L');
    return out;
  }

  private makeCombos(variant: PadVariant): PadKey[][] {
    const all = this.padKeys();
    const hands = all.filter((k) => isHand(k.move));
    const feet = all.filter((k) => !isHand(k.move));
    const out: PadKey[][] = [];
    for (let c = 0; c < COMBOS; c++) {
      const n = 2 + Math.floor(this.r() * 3);
      const combo: PadKey[] = [];
      if (variant === 'pads') {
        const pool = hands.length ? hands : all;
        for (let i = 0; i < n; i++) combo.push(this.pick(pool));
      } else if (variant === 'kickPads') {
        const pool = hands.length ? hands : all;
        for (let i = 0; i < n - 1; i++) combo.push(this.pick(pool));
        combo.push(this.pick(feet.length ? feet : all));
      } else {
        for (let i = 0; i < n; i++) combo.push(this.pick(all));
        const special = all.filter((k) => k.move.kind !== 'punch');
        if (special.length && combo.every((k) => k.move.kind === 'punch')) combo[n - 1] = this.pick(special);
      }
      out.push(combo);
    }
    return out;
  }

  private setCall(at: number): void {
    const k = this.combos[this.ci][this.si];
    this.beatAt = at;
    this.call = { text: k.label, key: k.key, down: k.down || undefined, opensAt: at - WINDOW, closesAt: at + WINDOW };
  }

  /** Nächster Schlag der Kombination oder Ende der Kombination. */
  private advance(nextAt: number, comboEndAt: number): void {
    this.si++;
    if (this.si < this.combos[this.ci].length) this.setCall(nextAt);
    else {
      this.call = null;
      this.comboEndAt = comboEndAt;
    }
  }

  protected partnerIntent(): Intent {
    return this.partnerKeys.intent({ block: true });
  }

  protected update(pi: Intent, prev: FighterAction, events: MatchEvent[]): void {
    const presses = this.attackPresses(pi);
    const started = this.startedStrike(prev);
    const c = this.call;
    const expected = c ? this.combos[this.ci][this.si] : null;
    if (c && expected && started === expected.move && this.tick >= c.opensAt && this.tick <= c.closesAt) {
      this.extras += presses - 1;
      this.pendingContact = true;
      const a = this.me.action;
      const endAt = this.tick + (a.kind === 'strike' ? a.total : 0);
      this.advance(Math.max(this.beatAt + BEAT, endAt + WINDOW + 1), endAt + 10);
    } else {
      this.extras += presses;
    }
    for (const e of events) {
      if (!this.pendingContact || e.side !== 0) continue;
      if (isPlayerHit(e, 0)) {
        this.hits++;
        this.pendingContact = false;
      } else if (e.type === 'whiff') {
        this.misses++;
        this.comboOk = false;
        this.pendingContact = false;
      }
    }
    if (this.call && this.tick > this.call.closesAt) {
      this.misses++;
      this.comboOk = false;
      this.advance(this.beatAt + BEAT, this.tick + 10);
    }
    if (this.comboEndAt >= 0 && this.tick >= this.comboEndAt && !this.pendingContact) {
      this.comboEndAt = -1;
      this.react(this.comboOk);
      this.ci++;
      if (this.ci >= this.combos.length) this.finish();
      else this.announceAt = this.tick + COMBO_PAUSE;
    }
    if (this.announceAt >= 0 && this.tick >= this.announceAt) {
      this.announceAt = -1;
      this.si = 0;
      this.comboOk = true;
      this.say(this.combos[this.ci].map((k) => k.move.name).join(' – ') + '!', COMBO_LEAD + 20);
      this.setCall(this.tick + COMBO_LEAD);
    }
    this.holdPads();
  }

  /** Der Trainer bleibt mit den Pratzen am Spieler dran. */
  private holdPads(): void {
    const me = this.me;
    const p = this.partner;
    const dir = p.x >= me.x ? 1 : -1;
    const target = me.x + dir * PAD_DIST;
    p.x += Math.max(-4, Math.min(4, target - p.x));
    p.x = Math.max(ARENA_LEFT, Math.min(ARENA_RIGHT, p.x));
  }

  protected quality(): number {
    return (this.hits - 0.5 * this.extras) / this.total;
  }
}

// ---------------------------------------------------------------- Angriffe des Trainers

const WINDUP = 30;
const COUNTER_WINDOW = 45;
const APPROACH_TIMEOUT = 600;

type AttackMode = 'evade' | 'counter' | 'counterKick';
type AttackState = 'rest' | 'approach' | 'windup' | 'strike' | 'counter';

/**
 * Der Trainer greift mit sichtbarem Ausholen an.
 * evade: ausweichen 1, blocken 0.5, getroffen 0 (nur Abwehr, Schläge zählen als Extra).
 * counter/counterKick: ausweichen und binnen 45 Ticks selbst treffen 1 (bei counterKick mit einem Kick),
 * nur ausweichen 0.4; geblockt und getroffen 0.5, nur geblockt 0.2.
 */
class AttackDrill extends DrillBase {
  protected readonly maxTicks: number;
  private readonly attacks: number;
  private readonly pool: MoveDef[];
  private state: AttackState = 'rest';
  private stateAt = 0;
  private restUntil = INTRO_TICKS;
  private move: MoveDef;
  private done_ = 0;
  private score = 0;
  private blocked = false;

  constructor(private readonly mode: AttackMode, player: StyleDef, partner: StyleDef, seed: number, lines: TrainerLines) {
    super(mode, player, partner, seed, lines, 180);
    this.attacks = mode === 'evade' ? 12 : 10;
    this.maxTicks = INTRO_TICKS + this.attacks * 700;
    if (mode === 'evade') this.stripped = ['grab', 'light', 'heavy', 'kick'];
    const moves = distanceMoves(this.partner);
    let pool: MoveDef[];
    if (mode === 'evade') pool = moves.filter((m) => m.kind === 'punch' && m.height === 'high');
    else if (mode === 'counterKick') pool = moves.filter((m) => m.kind === 'punch');
    else pool = moves;
    this.pool = pool.length ? pool : [this.partner.style.moves.j];
    this.move = this.pool[0];
  }

  private go(state: AttackState): void {
    this.state = state;
    this.stateAt = this.tick;
  }

  private approachDist(): number {
    return this.move.reach - 14;
  }

  protected partnerIntent(): Intent {
    const me = this.me;
    const p = this.partner;
    const toward: keyof Buttons = me.x >= p.x ? 'right' : 'left';
    const away: keyof Buttons = toward === 'right' ? 'left' : 'right';
    if (this.state === 'approach' && this.dist > this.approachDist()) return this.partnerKeys.intent({ [toward]: true });
    if (this.state === 'windup' && this.tick - this.stateAt >= WINDUP && isActionable(p)) {
      const k = keyForMove(p, this.move)!;
      this.go('strike');
      return this.partnerKeys.intent(k.down ? { down: true } : {}, [k.key]);
    }
    if (this.state === 'rest' && this.dist < 130) {
      const room = away === 'right' ? ARENA_RIGHT - p.x : p.x - ARENA_LEFT;
      if (room > 40) return this.partnerKeys.intent({ [away]: true });
    }
    return this.partnerKeys.intent();
  }

  /** Angriff fertig: zählen, Satz sagen, Pause. */
  private resolve(points: number, good: boolean): void {
    this.score += points;
    if (good) this.hits++;
    else this.misses++;
    this.done_++;
    this.call = null;
    this.react(good);
    this.restUntil = this.tick + 30 + Math.floor(this.r() * 40);
    this.go('rest');
  }

  protected update(pi: Intent, _prev: FighterAction, events: MatchEvent[]): void {
    const playerLanded = events.some((e) => isPlayerHit(e, 0));
    if (this.mode !== 'evade' && this.state !== 'counter') this.extras += this.attackPresses(pi);
    switch (this.state) {
      case 'rest':
        if (this.tick >= this.restUntil) {
          if (this.done_ >= this.attacks) {
            this.finish();
            return;
          }
          this.move = this.pick(this.pool);
          this.go('approach');
        }
        break;
      case 'approach':
        if (playerLanded) this.resolve(0, false);
        else if (this.dist <= this.approachDist() && isActionable(this.partner)) {
          this.go('windup');
          const p = this.partner;
          const closes = this.tick + WINDUP + frames(p, this.move.startup) + this.move.active;
          this.call = { text: `${this.move.name}!`, key: 'block', down: this.move.height === 'high' || undefined, opensAt: this.tick, closesAt: closes };
        } else if (this.tick - this.stateAt > APPROACH_TIMEOUT) this.resolve(0, false);
        break;
      case 'windup':
        if (playerLanded) this.resolve(0, false);
        break;
      case 'strike': {
        const mine = events.find((e) => e.side === 1 && (e.type === 'whiff' || isPlayerHit(e, 1)));
        if (playerLanded && !mine) this.resolve(0, false);
        else if (mine) this.strikeOutcome(mine);
        else if (this.partner.action.kind !== 'strike') this.resolve(0, false);
        break;
      }
      case 'counter': {
        const kickOk = this.mode !== 'counterKick' || (this.me.action.kind === 'strike' && this.me.action.move.kind === 'kick');
        if (playerLanded && kickOk) this.resolve(this.blocked ? 0.5 : 1, true);
        else if (this.call && this.tick > this.call.closesAt) this.resolve(this.blocked ? 0.2 : 0.4, false);
        break;
      }
    }
  }

  private strikeOutcome(e: MatchEvent): void {
    const dodged = e.type === 'whiff';
    const blocked = e.type === 'block';
    if (this.mode === 'evade') {
      if (dodged) this.resolve(1, true);
      else if (blocked) this.resolve(0.5, true);
      else this.resolve(0, false);
      return;
    }
    if (!dodged && !blocked) {
      this.resolve(0, false);
      return;
    }
    this.blocked = blocked;
    this.go('counter');
    const kick = this.mode === 'counterKick';
    this.call = { text: kick ? 'Kick!' : 'Konter!', key: kick ? 'kick' : 'light', opensAt: this.tick, closesAt: this.tick + COUNTER_WINDOW };
  }

  protected quality(): number {
    return (this.score - 0.5 * this.extras) / this.attacks;
  }
}

// ---------------------------------------------------------------- Ein- und Ausstieg

const INOUT_TICKS = 3600;
const OUT_DIST = 130;
/** So kurz vor dem Treffer muss man noch draußen gewesen sein. */
const ENTRY_TICKS = 24;
const EXIT_TICKS = 40;
const CLEAN_FOR_FULL = 8;
/** So lange darf man unter 120 px bleiben, bevor der Partner kontert (länger als eine saubere Aktion langsamer Stile braucht). */
const LINGER_TICKS = 60;

/**
 * Karate: mit J aus der Distanz (≥ 130 px) treffen und binnen 40 Ticks wieder draußen sein,
 * ohne Gegentreffer. Wer zu lange drin bleibt, wird vom Partner bestraft.
 */
class InOutDrill extends DrillBase {
  protected readonly maxTicks = INTRO_TICKS + INOUT_TICKS;
  private lastOut = 0;
  private inside = 0;
  private pendingAt = -1;
  private clean = 0;

  constructor(player: StyleDef, partner: StyleDef, seed: number, lines: TrainerLines) {
    super('inout', player, partner, seed, lines, 170);
  }

  protected partnerIntent(): Intent {
    const toward: keyof Buttons = this.me.x >= this.partner.x ? 'right' : 'left';
    if (this.inside >= LINGER_TICKS && isActionable(this.partner)) return this.partnerKeys.intent({}, ['light']);
    if (this.dist > 165 && isActionable(this.partner)) return this.partnerKeys.intent({ [toward]: true });
    return this.partnerKeys.intent();
  }

  protected update(_pi: Intent, _prev: FighterAction, events: MatchEvent[]): void {
    const a = this.me.action;
    const withJ = a.kind === 'strike' && a.move === this.me.style.moves.j;
    for (const e of events) {
      if (isPlayerHit(e, 0) && withJ && this.pendingAt < 0 && this.tick - this.lastOut <= ENTRY_TICKS) this.pendingAt = this.tick;
      if (e.side === 1 && (e.type === 'hit' || e.type === 'counter') && this.pendingAt >= 0) {
        this.pendingAt = -1;
        this.misses++;
        this.say(this.lines.scold);
      }
    }
    const d = this.dist;
    if (this.pendingAt >= 0) {
      if (d >= OUT_DIST) {
        this.pendingAt = -1;
        this.clean++;
        this.hits++;
        if (this.clean % 3 === 0) this.say(this.lines.praise);
      } else if (this.tick - this.pendingAt > EXIT_TICKS) {
        this.pendingAt = -1;
        this.misses++;
        this.react(false);
      }
    }
    if (d >= OUT_DIST) this.lastOut = this.tick;
    this.inside = d < 120 ? this.inside + 1 : 0;
  }

  protected quality(): number {
    return this.clean / CLEAN_FOR_FULL;
  }
}

export const STRIKING_DRILLS: Partial<Record<DrillId, DrillFactory>> = {
  pads: (a, b, s, l) => new PadsDrill('pads', a, b, s, l),
  kickPads: (a, b, s, l) => new PadsDrill('kickPads', a, b, s, l),
  thaiPads: (a, b, s, l) => new PadsDrill('thaiPads', a, b, s, l),
  evade: (a, b, s, l) => new AttackDrill('evade', a, b, s, l),
  counter: (a, b, s, l) => new AttackDrill('counter', a, b, s, l),
  counterKick: (a, b, s, l) => new AttackDrill('counterKick', a, b, s, l),
  inout: (a, b, s, l) => new InOutDrill(a, b, s, l),
};

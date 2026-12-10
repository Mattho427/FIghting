import type { Buttons, Intent } from '../core/input';
import { frames } from '../sim/fighter';
import { sprawlWindow } from '../sim/grapple';
import { ACTION_NAMES } from '../sim/ground';
import { isActionable } from '../sim/standup';
import { SUBMISSIONS } from '../sim/submission';
import type {
  Fighter, FighterAction, GroundActionKind, GroundPosition, MatchEvent, MoveDef, Side, SideKey, StyleDef, SubFamily, SubmissionId,
} from '../sim/types';
import { DrillBase, INTRO_TICKS, isPlayerHit, type DrillFactory, type Roll } from './base';
import type { DrillId, PressKey, TrainerLines } from './types';

/** Fenster einer „Jetzt!“-Ansage: ab der Ansage, Reaktionszeit inklusive. */
const CALL_WINDOW = 24;

/** Wird ein Takedown dieses Kämpfers in diesem Schritt entschieden? */
function takedownResolving(f: Fighter): boolean {
  const a = f.action;
  return a.kind === 'grapple' && a.td !== null && a.frame + 1 >= a.startup;
}

/** Neuer Griff in diesem Schritt begonnen? */
function startedGrapple(f: Fighter, prev: FighterAction): Extract<FighterAction, { kind: 'grapple' }> | null {
  return f.action !== prev && f.action.kind === 'grapple' ? f.action : null;
}

function sideKeyOf(i: Intent): SideKey | 'none' {
  if (i.held.left && !i.held.right) return 'left';
  if (i.held.right && !i.held.left) return 'right';
  return 'none';
}

function arrow(k: SideKey): string {
  return k === 'right' ? '→' : '←';
}

// ---------------------------------------------------------------- Clinch-Knie

const KNEE_CALLS = 10;

/** Muay Thai: im Clinch auf Ansage Knie landen. Knie außerhalb blockt der Partner (Extra). */
class ClinchKneesDrill extends DrillBase {
  protected readonly maxTicks = INTRO_TICKS + KNEE_CALLS * 400;
  private readonly knees: { key: PressKey; move: MoveDef }[];
  private calls = 0;
  private nextAt = INTRO_TICKS + 30;
  private answered = false;
  private pendingContact = false;
  private guardDownUntil = -1;
  private reclinchAt = -1;

  constructor(player: StyleDef, partner: StyleDef, seed: number, lines: TrainerLines) {
    super('clinchKnees', player, partner, seed, lines, 46);
    this.managesPhase = true;
    this.setupClinch();
    const mv = this.me.style.moves;
    const all: { key: PressKey; move: MoveDef }[] = [
      { key: 'light', move: mv.clinchJ },
      { key: 'heavy', move: mv.clinchK },
      { key: 'kick', move: mv.clinchL },
    ];
    const knees = all.filter((k) => k.move.kind === 'knee');
    this.knees = knees.length ? knees : [all[2]];
  }

  protected partnerIntent(): Intent {
    return this.partnerKeys.intent({ block: this.tick > this.guardDownUntil });
  }

  private next(): void {
    this.call = null;
    if (this.calls >= KNEE_CALLS) this.finish();
    else this.nextAt = this.tick + 80 + Math.floor(this.r() * 60);
  }

  protected update(pi: Intent, prev: FighterAction, events: MatchEvent[]): void {
    const m = this.match;
    if (m.clinch) m.clinch.idleTicks = 0;
    if (m.phase !== 'clinch') {
      if (this.reclinchAt < 0) this.reclinchAt = this.tick + 30;
      else if (this.tick >= this.reclinchAt) {
        this.reclinchAt = -1;
        this.setupClinch();
      }
    }
    const presses = this.attackPresses(pi);
    const started = this.startedStrike(prev);
    const c = this.call;
    if (c && started && !this.answered && started.kind === 'knee' && this.tick >= c.opensAt && this.tick <= c.closesAt) {
      this.answered = true;
      this.pendingContact = true;
      this.extras += presses - 1;
    } else this.extras += presses;
    for (const e of events) {
      if (!this.pendingContact || e.side !== 0) continue;
      if (isPlayerHit(e, 0)) {
        this.hits++;
        this.pendingContact = false;
        this.react(true);
        this.next();
      } else if (e.type === 'whiff') {
        this.misses++;
        this.pendingContact = false;
        this.next();
      }
    }
    if (this.call && !this.answered && this.tick > this.call.closesAt) {
      this.misses++;
      this.react(false);
      this.next();
    }
    if (!this.call && !this.pendingContact && this.nextAt >= 0 && this.tick >= this.nextAt && m.phase === 'clinch') {
      this.nextAt = -1;
      this.calls++;
      this.answered = false;
      const k = this.pick(this.knees);
      this.call = { text: 'Knie!', key: k.key, opensAt: this.tick, closesAt: this.tick + CALL_WINDOW };
      this.guardDownUntil = this.tick + CALL_WINDOW + 20;
    }
  }

  protected quality(): number {
    return (this.hits - 0.5 * this.extras) / KNEE_CALLS;
  }
}

// ---------------------------------------------------------------- Würfe

const THROW_CALLS = 8;

/** Judo: im Clinch auf „Jetzt!“ werfen. Im Fenster gelingt der Wurf sicher, sonst sprawlt der Partner. */
class ThrowsDrill extends DrillBase {
  protected readonly maxTicks = INTRO_TICKS + THROW_CALLS * 500;
  private calls = 0;
  private nextAt = INTRO_TICKS + 30;
  private answered = false;
  private attemptInWindow = false;
  private resetAt = -1;

  constructor(player: StyleDef, partner: StyleDef, seed: number, lines: TrainerLines) {
    super('throws', player, partner, seed, lines, 46);
    this.managesPhase = true;
    this.stripped = ['light', 'heavy', 'kick'];
    this.setupClinch();
  }

  protected rollFor(): Roll | null {
    if (!takedownResolving(this.me)) return null;
    return this.attemptInWindow ? 'low' : 'high';
  }

  protected partnerIntent(): Intent {
    return this.partnerKeys.intent();
  }

  private next(delay: number): void {
    this.call = null;
    this.answered = false;
    this.attemptInWindow = false;
    if (this.calls >= THROW_CALLS) this.finish();
    else this.nextAt = this.tick + delay + Math.floor(this.r() * 60);
  }

  protected update(pi: Intent, prev: FighterAction, events: MatchEvent[]): void {
    const m = this.match;
    if (m.clinch) m.clinch.idleTicks = 0;
    const c = this.call;
    const g = startedGrapple(this.me, prev);
    let answeredNow = false;
    if (g) {
      const inWindow = !!c && !this.answered && g.grapple === 'clinchTakedown' && this.tick >= c.opensAt && this.tick <= c.closesAt;
      this.attemptInWindow = inWindow;
      if (inWindow) {
        this.answered = true;
        answeredNow = true;
      }
    }
    if (pi.pressed.grab && !answeredNow) this.extras++;
    for (const e of events) {
      if ((e.type === 'throw' || e.type === 'takedown') && e.side === 0) {
        if (this.answered) {
          this.hits++;
          this.react(true);
        }
        this.resetAt = this.tick + 90;
        this.next(60);
      }
    }
    if (this.call && !this.answered && this.tick > this.call.closesAt) {
      this.misses++;
      this.react(false);
      this.next(60);
    }
    // Neuer Start im Clinch: nach einem Wurf, nach Guard-Ziehen oder wenn der Clinch gelöst wurde
    if (m.phase !== 'clinch' && this.resetAt < 0) this.resetAt = this.tick + 30;
    if (this.resetAt >= 0 && this.tick >= this.resetAt) {
      this.resetAt = -1;
      if (!this.done) this.setupClinch();
    }
    if (!this.call && this.nextAt >= 0 && this.tick >= this.nextAt && m.phase === 'clinch' && isActionable(this.me)) {
      this.nextAt = -1;
      this.calls++;
      this.call = { text: 'Jetzt!', key: 'grab', opensAt: this.tick, closesAt: this.tick + CALL_WINDOW };
    }
  }

  protected quality(): number {
    return (this.hits - 0.5 * this.extras) / THROW_CALLS;
  }
}

// ---------------------------------------------------------------- Shoot unter dem Jab

const SHOOT_JABS = 10;
const SHOOT_GAP = 100;
/** Sichtbares Ausholen vor dem Jab. */
const JAB_TELL = 12;

/**
 * Ringen: Der Partner jabbt in zufälligen Abständen (60–120 Ticks). Ein Shoot, der zwischen Ausholen
 * und Ende des Jab-Startups beginnt, gelingt sicher; jeder andere Shoot wird gesprawlt.
 */
class ShootTimingDrill extends DrillBase {
  protected readonly maxTicks = INTRO_TICKS + SHOOT_JABS * 400;
  private jabs = 0;
  private jabAt: number;
  private jabbed = false;
  private answered = false;
  private attemptInWindow = false;
  private resetAt = -1;

  constructor(player: StyleDef, partner: StyleDef, seed: number, lines: TrainerLines) {
    super('shootTiming', player, partner, seed, lines, SHOOT_GAP);
    this.managesPhase = true;
    this.stripped = ['light', 'heavy', 'kick'];
    this.jabAt = INTRO_TICKS + this.gapTicks();
  }

  private gapTicks(): number {
    return 60 + Math.floor(this.r() * 61);
  }

  protected rollFor(): Roll | null {
    if (!takedownResolving(this.me)) return null;
    return this.attemptInWindow ? 'low' : 'high';
  }

  protected partnerIntent(): Intent {
    const p = this.partner;
    if (this.jabAt >= 0 && !this.jabbed && this.tick >= this.jabAt && this.match.phase === 'distance' && isActionable(p)) {
      this.jabbed = true;
      return this.partnerKeys.intent({}, ['light']);
    }
    return this.partnerKeys.intent();
  }

  private endCycle(delay: number): void {
    this.call = null;
    this.jabs++;
    this.jabAt = -1;
    this.resetAt = this.tick + delay;
  }

  protected update(pi: Intent, prev: FighterAction, events: MatchEvent[]): void {
    const m = this.match;
    if (m.clinch) m.clinch.idleTicks = 0;
    if (m.ground) m.ground.idleTicks = 0;
    // Ansage: Ausholen sichtbar machen
    if (this.jabAt >= 0 && !this.call && !this.answered && this.tick >= this.jabAt - JAB_TELL) {
      const startup = frames(this.partner, this.partner.style.moves.j.startup);
      this.call = { text: 'Jab!', key: 'grab', down: true, opensAt: this.tick, closesAt: this.jabAt + Math.max(1, startup - 4) };
    }
    const c = this.call;
    const g = startedGrapple(this.me, prev);
    let answeredNow = false;
    if (g) {
      const inWindow = !!c && !this.answered && g.grapple === 'shoot' && this.tick >= c.opensAt && this.tick <= c.closesAt;
      this.attemptInWindow = inWindow;
      if (inWindow) {
        this.answered = true;
        answeredNow = true;
      }
    }
    if (pi.pressed.grab && !answeredNow) this.extras++;
    for (const e of events) {
      if (e.type === 'takedown' && e.side === 0 && this.answered && this.jabAt >= 0) {
        this.hits++;
        this.react(true);
        this.endCycle(50);
      } else if (e.type === 'whiff' && e.side === 0 && this.answered && this.jabAt >= 0) {
        this.misses++;
        this.react(false);
        this.endCycle(40);
      }
    }
    if (this.call && !this.answered && this.tick > this.call.closesAt) {
      this.misses++;
      this.react(false);
      this.endCycle(40);
    }
    // Clinch statt Shoot: Fehlversuch, zurück in den Stand
    if (m.phase === 'clinch' && this.resetAt < 0) {
      this.misses++;
      this.react(false);
      this.endCycle(20);
    }
    if (this.resetAt >= 0 && this.tick >= this.resetAt) {
      this.resetAt = -1;
      if (this.jabs >= SHOOT_JABS) this.finish();
      else {
        this.setupStance(SHOOT_GAP);
        this.jabAt = this.tick + this.gapTicks();
        this.jabbed = false;
        this.answered = false;
        this.attemptInWindow = false;
      }
    }
  }

  protected quality(): number {
    return (this.hits - 0.5 * this.extras) / SHOOT_JABS;
  }
}

// ---------------------------------------------------------------- Sprawl

const SPRAWL_SHOTS = 10;
const SHOOT_TELL = 10;

/** Ringen: Der Partner schießt aus wechselnden Abständen; rechtzeitig Leertaste = Sprawl. */
class SprawlDrill extends DrillBase {
  protected readonly maxTicks = INTRO_TICKS + SPRAWL_SHOTS * 400;
  private shots = 0;
  private shootAt: number;
  private gap = 120;
  private shooting = false;
  private validPress = false;
  private resetAt = -1;

  constructor(player: StyleDef, partner: StyleDef, seed: number, lines: TrainerLines) {
    super('sprawl', player, partner, seed, lines, 120);
    this.managesPhase = true;
    this.stripped = ['light', 'heavy', 'kick', 'grab'];
    this.shootAt = INTRO_TICKS + 50 + Math.floor(this.r() * 50);
  }

  private partnerShooting(): boolean {
    const a = this.partner.action;
    return a.kind === 'grapple' && a.grapple === 'shoot';
  }

  protected rollFor(pi: Intent): Roll | null {
    if (!takedownResolving(this.partner)) return null;
    const t = this.match.tick + 1;
    const pressedAt = pi.pressed.block ? t : this.me.blockPressedAt;
    return t - pressedAt <= sprawlWindow(this.me) ? 'high' : 'low';
  }

  protected partnerIntent(): Intent {
    const p = this.partner;
    const toward: keyof Buttons = this.me.x >= p.x ? 'right' : 'left';
    if (this.shootAt < 0 || this.match.phase !== 'distance' || !isActionable(p)) return this.partnerKeys.intent();
    if (this.tick >= this.shootAt) {
      this.shootAt = -1;
      return this.partnerKeys.intent({ down: true }, ['grab']);
    }
    if (this.tick >= this.shootAt - SHOOT_TELL) return this.partnerKeys.intent({ down: true });
    if (this.dist > this.gap + 4) return this.partnerKeys.intent({ [toward]: true });
    return this.partnerKeys.intent();
  }

  private endShot(delay: number): void {
    this.call = null;
    this.shots++;
    this.shooting = false;
    this.resetAt = this.tick + delay;
  }

  protected update(pi: Intent, _prev: FighterAction, events: MatchEvent[]): void {
    const m = this.match;
    if (m.ground) m.ground.idleTicks = 0;
    if (!this.shooting && this.partnerShooting()) {
      const a = this.partner.action;
      this.shooting = true;
      this.validPress = false;
      if (a.kind === 'grapple') this.call = { text: 'Sprawl!', key: 'block', opensAt: this.tick, closesAt: this.tick + a.startup - 1 };
    }
    if (pi.pressed.block) {
      if (this.shooting && !this.validPress) this.validPress = true;
      else this.extras++;
    }
    for (const e of events) {
      if (e.type === 'sprawl' && e.side === 0) {
        this.hits++;
        this.react(true);
        this.endShot(40);
      } else if ((e.type === 'takedown' || e.type === 'whiff') && e.side === 1 && this.shooting) {
        this.misses++;
        this.react(false);
        this.endShot(50);
      }
    }
    if (this.resetAt >= 0 && this.tick >= this.resetAt) {
      this.resetAt = -1;
      if (this.shots >= SPRAWL_SHOTS) this.finish();
      else {
        this.gap = 100 + Math.floor(this.r() * 46);
        this.setupStance(this.gap);
        this.shootAt = this.tick + 50 + Math.floor(this.r() * 50);
      }
    }
  }

  protected quality(): number {
    return (this.hits - 0.5 * this.extras) / SPRAWL_SHOTS;
  }
}

// ---------------------------------------------------------------- Positionen und Osaekomi

interface GroundItem {
  /** Wer oben liegt. */
  top: Side;
  position: GroundPosition;
  /** Eigene Aktion auf Ansage (sonst: Angriff des Partners abwehren). */
  own?: GroundActionKind;
  text?: string;
}

const POSITIONS_DEFENSE: GroundItem[] = [
  { top: 1, position: 'closedGuard' },
  { top: 0, position: 'closedGuard' },
  { top: 1, position: 'halfGuard' },
  { top: 0, position: 'halfGuard' },
  { top: 1, position: 'sideControl' },
  { top: 0, position: 'sideControl' },
  { top: 1, position: 'mount' },
  { top: 0, position: 'mount' },
];
const POSITIONS_OFFENSE: GroundItem[] = [
  { top: 0, position: 'closedGuard', own: 'advance', text: 'Pass!' },
  { top: 1, position: 'halfGuard', own: 'sweep', text: 'Sweep!' },
  { top: 1, position: 'sideControl', own: 'escape', text: 'Befreien!' },
];
const OWN_WINDOW = 40;

/**
 * BJJ-Positions-Drill: 8 Angriffe des Partners lesen und abwehren (Leertaste + Richtung),
 * dann 6 eigene Aktionen auf Ansage. Judo-Osaekomi: oben in Side Control 12 Befreiungen abwehren.
 */
class GroundDrill extends DrillBase {
  protected readonly maxTicks: number;
  private readonly items: GroundItem[];
  private index = 0;
  private actAt = -1;
  private nextItemAt = INTRO_TICKS;
  private needsSetup = true;
  private partnerPending = false;
  private answered = false;
  private attemptInWindow = false;

  constructor(private readonly mode: 'positions' | 'osaekomi', player: StyleDef, partner: StyleDef, seed: number, lines: TrainerLines) {
    super(mode, player, partner, seed, lines, 46);
    this.managesPhase = true;
    this.items = mode === 'osaekomi'
      ? Array.from({ length: 12 }, () => ({ top: 0 as Side, position: 'sideControl' as GroundPosition }))
      : [...POSITIONS_DEFENSE, ...POSITIONS_OFFENSE, ...POSITIONS_OFFENSE];
    this.maxTicks = INTRO_TICKS + this.items.length * 400;
    const first = this.items[0];
    this.setupGround(first.top, first.position);
    this.needsSetup = false;
  }

  private get item(): GroundItem {
    return this.items[Math.min(this.index, this.items.length - 1)];
  }

  protected rollFor(pi: Intent): Roll | null {
    const g = this.match.ground;
    const p = g?.pending;
    if (!g || !p || p.frame + 1 < p.window) return null;
    if (p.by === 1) {
      const def = p.defense ?? (pi.pressed.block && this.me.defendLockout <= 1 ? sideKeyOf(pi) : null);
      return def === p.dirKey ? 'high' : 'low';
    }
    return this.attemptInWindow ? 'low' : 'high';
  }

  protected partnerIntent(): Intent {
    const g = this.match.ground;
    if (this.item.own || !g || this.actAt < 0 || this.tick < this.actAt) return this.partnerKeys.intent();
    if (g.pending || g.strike || g.cooldown[1] > 0) return this.partnerKeys.intent();
    this.actAt = -1;
    const dir: keyof Buttons = this.r() < 0.5 ? 'left' : 'right';
    return this.partnerKeys.intent({ [dir]: true }, ['grab']);
  }

  /** Nächster Punkt: neu aufstellen (Osaekomi nur, wenn der Partner rausgekommen ist). */
  private nextItem(resetPosition: boolean): void {
    this.call = null;
    this.partnerPending = false;
    this.answered = false;
    this.attemptInWindow = false;
    this.index++;
    if (this.index >= this.items.length) {
      this.finish();
      return;
    }
    this.needsSetup = resetPosition || this.mode === 'positions';
    this.nextItemAt = this.tick + 40;
  }

  protected update(pi: Intent, _prev: FighterAction, events: MatchEvent[]): void {
    const m = this.match;
    const g = m.ground;
    if (g) g.idleTicks = 0;
    const it = this.item;
    this.stripped = it.own ? ['light', 'heavy', 'kick'] : ['light', 'heavy', 'kick', 'grab'];
    // Partner greift an: Ansage mit Richtung
    if (g?.pending && g.pending.by === 1 && !this.partnerPending) {
      this.partnerPending = true;
      this.call = { text: `${ACTION_NAMES[g.pending.kind]} ${arrow(g.pending.dirKey)}`, key: 'block', opensAt: this.tick, closesAt: this.tick + g.pending.window - 1 };
    }
    if (pi.pressed.block && !(g?.pending && g.pending.by === 1 && this.partnerPending && this.call)) this.extras++;
    // Eigene Aktion
    if (g?.pending && g.pending.by === 0 && g.pending.frame === 1) {
      const c = this.call;
      const ok = !!c && !!it.own && !this.answered && g.pending.kind === it.own && this.tick >= c.opensAt && this.tick <= c.closesAt;
      this.attemptInWindow = ok;
      if (ok) this.answered = true;
      else this.extras++;
    }
    for (const e of events) {
      if (it.own) {
        if (this.answered && e.side === 0 && (e.type === 'position' || e.type === 'sweep' || e.type === 'escape')) {
          this.hits++;
          this.react(true);
          this.nextItem(true);
          return;
        }
      } else if (this.partnerPending) {
        if (e.type === 'defended' && e.side === 0) {
          this.hits++;
          this.react(true);
          this.nextItem(false);
          return;
        }
        if (e.side === 1 && (e.type === 'position' || e.type === 'sweep' || e.type === 'escape')) {
          this.misses++;
          this.react(false);
          this.nextItem(true);
          return;
        }
      }
    }
    if (it.own && this.call && !this.answered && this.tick > this.call.closesAt) {
      this.misses++;
      this.react(false);
      this.nextItem(true);
      return;
    }
    if (this.nextItemAt >= 0 && this.tick >= this.nextItemAt) {
      this.nextItemAt = -1;
      const next = this.item;
      if (this.needsSetup || m.phase !== 'ground') this.setupGround(next.top, next.position);
      this.needsSetup = false;
      if (next.own) this.call = { text: next.text!, key: 'grab', opensAt: this.tick + 40, closesAt: this.tick + 40 + OWN_WINDOW };
      else this.actAt = this.tick + 40 + Math.floor(this.r() * 40);
    }
    // Wer aufsteht oder im Stand landet, kommt zurück auf den Boden
    if (m.phase !== 'ground' && m.phase !== 'submission' && this.nextItemAt < 0) {
      this.call = null;
      this.partnerPending = false;
      this.needsSetup = true;
      this.nextItemAt = this.tick + 30;
    }
  }

  protected quality(): number {
    return (this.hits - 0.5 * this.extras) / this.items.length;
  }
}

// ---------------------------------------------------------------- Submission-Kette

const SUB_ROUNDS = 5;
const SUB_START_WINDOW = 120;
const SUB_LIMIT = 300;
const SUB_FAST = 200;
const RHYTHM_MIN = 8;

const SUB_SETUP: Record<SubFamily, { position: GroundPosition; top: boolean; alt: boolean; id: SubmissionId }> = {
  kimura: { position: 'sideControl', top: true, alt: false, id: 'kimura' },
  armbar: { position: 'mount', top: true, alt: false, id: 'armbar' },
  rnc: { position: 'backControl', top: true, alt: false, id: 'rnc' },
  triangle: { position: 'closedGuard', top: false, alt: false, id: 'triangle' },
};
const FAMILY_ORDER: SubFamily[] = ['kimura', 'armbar', 'triangle', 'rnc'];

/**
 * BJJ: 5 Submissions aus passender Position (nur gelernte; ohne gelernte die Kimura aus Side Control).
 * Aufgabe binnen 300 Ticks zählt, bis 200 Ticks voll. Drücken schneller als alle 8 Ticks ist Hämmern.
 */
class SubChainDrill extends DrillBase {
  protected readonly maxTicks = INTRO_TICKS + SUB_ROUNDS * 700;
  private readonly rounds: SubFamily[];
  private round = 0;
  private score = 0;
  private callAt = INTRO_TICKS;
  private nextRoundAt = -1;
  private answered = false;
  private attemptInWindow = false;
  private subAt = -1;
  private lastPress = -99;

  constructor(player: StyleDef, partner: StyleDef, seed: number, lines: TrainerLines) {
    const own = player.submissions.length ? player : { ...player, submissions: ['kimura'] as SubFamily[] };
    // Der Trainingspartner wehrt sich nur leicht: nicht stärker als die eigene Submission-Technik
    const soft = { ...partner, stats: { ...partner.stats, groundDefense: Math.min(partner.stats.groundDefense, own.stats.submissions) } };
    super('subChain', own, soft, seed, lines, 46);
    this.managesPhase = true;
    const known = FAMILY_ORDER.filter((f) => own.submissions.includes(f));
    this.rounds = Array.from({ length: SUB_ROUNDS }, (_, i) => known[i % known.length]);
    this.setupRound();
  }

  private setupRound(): void {
    const s = SUB_SETUP[this.rounds[this.round]];
    this.setupGround(s.top ? 0 : 1, s.position);
    this.answered = false;
    this.attemptInWindow = false;
    this.subAt = -1;
  }

  protected rollFor(): Roll | null {
    const p = this.match.ground?.pending;
    if (!p || p.by !== 0 || p.frame + 1 < p.window) return null;
    return this.attemptInWindow ? 'low' : 'high';
  }

  protected partnerIntent(): Intent {
    return this.partnerKeys.intent();
  }

  private endRound(points: number, good: boolean): void {
    this.score += points;
    if (good) this.hits++;
    else this.misses++;
    this.react(good);
    this.call = null;
    this.subAt = -1;
    this.round++;
    this.nextRoundAt = this.tick + 60;
  }

  protected update(pi: Intent, _prev: FighterAction, events: MatchEvent[]): void {
    const m = this.match;
    const g = m.ground;
    if (g) g.idleTicks = 0;
    const inSub = m.phase === 'submission';
    this.stripped = inSub ? [] : ['light', 'heavy', 'grab'];
    const presses = this.attackPresses(pi);
    if (inSub && presses > 0) {
      if (this.tick - this.lastPress < RHYTHM_MIN) this.extras += presses;
      this.lastPress = this.tick;
    }
    // Ansatz der Submission
    if (g?.pending && g.pending.by === 0 && g.pending.frame === 1) {
      const c = this.call;
      const ok = !!c && !this.answered && g.pending.kind === 'submission' && this.tick >= c.opensAt && this.tick <= c.closesAt;
      this.attemptInWindow = ok;
      if (ok) this.answered = true;
      else this.extras++;
    }
    for (const e of events) {
      if (e.type === 'subStart' && e.side === 0 && this.answered) {
        this.subAt = this.tick;
        this.lastPress = -99;
        this.call = { text: 'Im Rhythmus!', key: 'light', opensAt: this.tick, closesAt: this.tick + SUB_LIMIT };
      } else if (e.type === 'tap' && e.side === 0 && this.subAt >= 0) {
        const t = this.tick - this.subAt;
        this.endRound(t <= SUB_FAST ? 1 : Math.max(0.5, 1 - (0.5 * (t - SUB_FAST)) / (SUB_LIMIT - SUB_FAST)), true);
      } else if (e.type === 'subEscape' && this.subAt >= 0) {
        this.endRound(0, false);
      }
    }
    if (this.subAt >= 0 && this.tick - this.subAt > SUB_LIMIT) this.endRound(0, false);
    if (this.call && this.subAt < 0 && !this.answered && this.tick > this.call.closesAt) this.endRound(0, false);
    if (this.nextRoundAt >= 0 && this.tick >= this.nextRoundAt) {
      this.nextRoundAt = -1;
      if (this.round >= SUB_ROUNDS) {
        this.finish();
        return;
      }
      this.setupRound();
      this.callAt = this.tick + 40;
    }
    if (this.callAt >= 0 && this.tick >= this.callAt && m.phase === 'ground') {
      this.callAt = -1;
      const s = SUB_SETUP[this.rounds[this.round]];
      this.call = {
        text: `${SUBMISSIONS[s.id].name}!`, key: 'kick', down: s.alt || undefined,
        opensAt: this.tick, closesAt: this.tick + SUB_START_WINDOW,
      };
    }
    // Aus der Position gerutscht (z. B. aufgestanden): neu aufstellen, Ansage bleibt
    if (m.phase === 'distance' && this.nextRoundAt < 0 && !this.done) {
      const keep = this.call;
      this.setupRound();
      this.call = keep;
    }
  }

  protected quality(): number {
    return (this.score - 0.5 * this.extras) / SUB_ROUNDS;
  }
}

export const GRAPPLING_DRILLS: Partial<Record<DrillId, DrillFactory>> = {
  clinchKnees: (a, b, s, l) => new ClinchKneesDrill(a, b, s, l),
  throws: (a, b, s, l) => new ThrowsDrill(a, b, s, l),
  shootTiming: (a, b, s, l) => new ShootTimingDrill(a, b, s, l),
  sprawl: (a, b, s, l) => new SprawlDrill(a, b, s, l),
  positions: (a, b, s, l) => new GroundDrill('positions', a, b, s, l),
  osaekomi: (a, b, s, l) => new GroundDrill('osaekomi', a, b, s, l),
  subChain: (a, b, s, l) => new SubChainDrill(a, b, s, l),
};

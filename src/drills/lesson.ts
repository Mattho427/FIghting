import type { Buttons, Intent } from '../core/input';
import { CLINCH_DISTANCE } from '../sim/constants';
import { sprawlWindow } from '../sim/grapple';
import { isActionable } from '../sim/standup';
import type { FighterAction, MatchEvent, MoveDef, Phase, StyleDef } from '../sim/types';
import { DrillBase, type Roll } from './base';
import { takedownResolving } from './grappling';
import type { PressKey, TrainerLines } from './types';

export type LessonStepId =
  | 'walkIn' | 'walkOut' | 'block' | 'jab' | 'heavy' | 'kick'
  | 'sprawl' | 'clinch' | 'breakClinch' | 'takedown' | 'standUp';

const ORDER: LessonStepId[] = ['walkIn', 'walkOut', 'block', 'jab', 'heavy', 'kick', 'sprawl', 'clinch', 'breakClinch', 'takedown', 'standUp'];
const ALL_KEYS: PressKey[] = ['light', 'heavy', 'kick', 'grab', 'block'];

/** Wartezeit nach einem geschafften Schritt (Lob), bevor der nächste beginnt. */
const NEXT_TICKS = 70;
/** So lange ohne Fortschritt, dann sagt der Trainer die Aufgabe noch einmal. */
export const REPEAT_TICKS = 900;
/** Nach einem schiefgegangenen Versuch (z. B. zu spät gesprawlt) kurz liegen lassen, dann neu aufstellen. */
const RESET_TICKS = 70;
const BLOCK_EVERY = 55;
const SHOOT_TELL = 10;

interface StepDef {
  line: string;
  text: string;
  keys: string;
  goal: number;
  allow: PressKey[];
  /** In welchen Phasen der Schritt spielt; alles andere wird nach kurzer Zeit neu aufgestellt. */
  phases: Phase[];
}

function steps(player: StyleDef): Record<LessonStepId, StepDef> {
  const mv = player.moves;
  return {
    walkIn: { line: 'Erster Abend. Ich zeig dir die Grundlagen. Komm her zu mir.', text: 'Geh zum Trainer', keys: 'D halten · ►', goal: 1, allow: [], phases: ['distance'] },
    walkOut: { line: 'Gut. Und wieder raus, auf Abstand.', text: 'Geh auf Abstand', keys: 'A halten · ◄', goal: 1, allow: [], phases: ['distance'] },
    block: { line: 'Ich schlag jetzt. Deckung hoch und halten!', text: 'Blocke 3 Schläge', keys: 'LEERTASTE halten · BLOCK', goal: 3, allow: ['block'], phases: ['distance'] },
    jab: { line: 'Jetzt du. Der Jab: schnell und gerade.', text: `3 Treffer: ${mv.j.name}`, keys: 'J · LEICHT', goal: 3, allow: ['light'], phases: ['distance'] },
    heavy: { line: 'Jetzt mit Gewicht dahinter.', text: `2 Treffer: ${mv.k?.name ?? ''}`, keys: 'K · SCHWER', goal: 2, allow: ['heavy'], phases: ['distance'] },
    kick: { line: 'Und jetzt L.', text: `2 Treffer: ${mv.l?.name ?? ''}`, keys: 'L · KICK', goal: 2, allow: ['kick'], phases: ['distance'] },
    sprawl: { line: 'Jetzt geh ich an deine Beine. Wenn ich abtauche: Leertaste!', text: 'Wehre 2 Takedowns ab', keys: 'LEERTASTE · BLOCK, wenn er abtaucht', goal: 2, allow: ['block'], phases: ['distance'] },
    clinch: { line: 'Komm nah ran und pack mich.', text: 'Geh in den Clinch', keys: 'nah ran, dann I · GREIFEN', goal: 1, allow: ['grab'], phases: ['distance', 'clinch'] },
    breakClinch: { line: 'Und wieder raus aus dem Clinch.', text: 'Löse den Clinch', keys: 'W halten · ▲', goal: 1, allow: [], phases: ['clinch', 'distance'] },
    takedown: { line: 'Jetzt bringst du mich runter. Lauf rein und greif.', text: 'Bring ihn zu Boden', keys: 'D halten + I · GREIFEN', goal: 1, allow: ['grab'], phases: ['distance', 'clinch', 'ground'] },
    standUp: { line: 'Gut. Und wieder hoch.', text: 'Steh auf', keys: 'W · ▲', goal: 1, allow: [], phases: ['ground', 'distance'] },
  };
}

export const LESSON_DONE_LINE = 'Das war’s für heute. Morgen geht’s richtig los.';
const PRAISE = ['Gut!', 'Genau so.', 'Sauber.', 'Ja!'];
const TOO_LATE = 'Zu spät. Noch mal – achte darauf, wann ich abtauche.';
const WRONG = 'Noch mal von vorn.';

/**
 * Der erste Abend: der Trainer zeigt die Grundlagen Schritt für Schritt, auf der echten Simulation.
 * Nichts kann scheitern, es wird nur wiederholt; keine Wertung, keine EP.
 */
export class Lesson extends DrillBase<'lesson'> {
  protected readonly maxTicks = 60 * 60 * 30;
  readonly steps: LessonStepId[];
  index = 0;
  progress = 0;
  private readonly defs: Record<LessonStepId, StepDef>;
  private nextAt = -1;
  private resetAt = -1;
  private quietSince = 0;
  private lastStrike: MoveDef | null = null;
  private nextJab = 0;
  private shootAt = -1;

  constructor(player: StyleDef, partner: StyleDef, seed: number, lines: TrainerLines) {
    super('lesson', player, partner, seed, lines, 400);
    this.managesPhase = true;
    this.defs = steps(player);
    this.steps = ORDER.filter((s) => (s === 'heavy' ? !!player.moves.k : s === 'kick' ? !!player.moves.l : true));
    this.enter();
  }

  get current(): LessonStepId | null {
    return this.done ? null : this.steps[this.index];
  }

  get goal(): number {
    const c = this.current;
    return c ? this.defs[c].goal : 0;
  }

  task(): { text: string; keys: string } {
    const c = this.current;
    return c ? { text: this.defs[c].text, keys: this.defs[c].keys } : { text: '', keys: '' };
  }

  /** Gerade Lob und Pause zwischen zwei Schritten? */
  get between(): boolean {
    return this.nextAt >= 0;
  }

  private def(): StepDef {
    return this.defs[this.steps[this.index]];
  }

  private enter(): void {
    const id = this.steps[this.index];
    const d = this.defs[id];
    this.progress = 0;
    this.stripped = ALL_KEYS.filter((k) => !d.allow.includes(k));
    this.quietSince = this.tick;
    this.say(d.line, 200);
    this.setupFor(id);
  }

  private setupFor(id: LessonStepId): void {
    const mv = this.me.style.moves;
    const reach = (m: MoveDef | null) => Math.max(CLINCH_DISTANCE + 10, (m ?? mv.j).reach - 14);
    this.lastStrike = null;
    switch (id) {
      case 'walkIn': this.setupStance(400); break;
      case 'walkOut': break;
      case 'block': this.setupStance(200); this.nextJab = this.tick + 60; break;
      case 'jab': this.setupStance(reach(mv.j)); break;
      case 'heavy': this.setupStance(reach(mv.k)); break;
      case 'kick': this.setupStance(reach(mv.l)); break;
      case 'sprawl': this.setupStance(120); this.shootAt = this.tick + 80; break;
      case 'clinch': this.setupStance(CLINCH_DISTANCE + 16); break;
      case 'breakClinch': if (this.match.phase !== 'clinch') this.setupClinch(); break;
      case 'takedown': this.setupStance(Math.max(CLINCH_DISTANCE + 14, this.me.style.grappling.shoot.range - 24)); break;
      case 'standUp': break;
    }
  }

  private count(n = 1): void {
    if (this.nextAt >= 0 || this.done) return;
    this.progress = Math.min(this.goal, this.progress + n);
    this.quietSince = this.tick;
    if (this.progress >= this.goal) {
      this.say(this.pick(PRAISE), NEXT_TICKS);
      this.nextAt = this.tick + NEXT_TICKS;
      this.stripped = [...ALL_KEYS];
    }
  }

  protected rollFor(pi: Intent): Roll | null {
    const id = this.current;
    if (id === 'sprawl' && takedownResolving(this.partner)) {
      const t = this.match.tick + 1;
      const pressedAt = pi.pressed.block ? t : this.me.blockPressedAt;
      return t - pressedAt <= sprawlWindow(this.me) ? 'high' : 'low';
    }
    // Im ersten Abend gelingt der eigene Takedown und das Aufstehen immer.
    if (id === 'takedown' && takedownResolving(this.me)) return 'low';
    const p = this.match.ground?.pending;
    if (p && p.by === 0 && p.frame + 1 >= p.window) return 'low';
    return null;
  }

  protected partnerIntent(): Intent {
    const p = this.partner;
    const id = this.current;
    const toward: keyof Buttons = this.me.x >= p.x ? 'right' : 'left';
    if (this.nextAt >= 0 || this.resetAt >= 0 || this.match.phase !== 'distance' || !isActionable(p)) return this.partnerKeys.intent();
    if (id === 'block') {
      if (this.dist > p.style.moves.j.reach - 10) return this.partnerKeys.intent({ [toward]: true });
      if (this.tick >= this.nextJab) {
        this.nextJab = this.tick + BLOCK_EVERY;
        return this.partnerKeys.intent({}, ['light']);
      }
      return this.partnerKeys.intent();
    }
    if (id === 'sprawl' && this.shootAt >= 0) {
      // Erst ran, dann abtauchen: aus der Ferne schießt er nicht (sonst ginge der Schuss ins Leere).
      if (this.dist > 124) {
        this.shootAt = Math.max(this.shootAt, this.tick + SHOOT_TELL + 1);
        return this.partnerKeys.intent({ [toward]: true });
      }
      if (this.tick >= this.shootAt) {
        this.shootAt = -1;
        return this.partnerKeys.intent({ down: true }, ['grab']);
      }
      if (this.tick >= this.shootAt - SHOOT_TELL) return this.partnerKeys.intent({ down: true });
      return this.partnerKeys.intent();
    }
    // Bei den eigenen Schlägen kommt der Trainer nach, wenn du zu weit weg stehst.
    const strike = id === 'jab' ? this.me.style.moves.j : id === 'heavy' ? this.me.style.moves.k : id === 'kick' ? this.me.style.moves.l : null;
    if (strike && this.dist > strike.reach + 10) return this.partnerKeys.intent({ [toward]: true });
    return this.partnerKeys.intent();
  }

  protected update(_pi: Intent, prev: FighterAction, events: MatchEvent[]): void {
    const m = this.match;
    const id = this.steps[this.index];
    if (m.ground) m.ground.idleTicks = 0;
    // Kein Ringrichter im Gym: Clinch und Boden werden nicht wegen Leerlaufs getrennt.
    if (m.clinch) m.clinch.idleTicks = 0;
    const started = this.startedStrike(prev);
    if (started) this.lastStrike = started;

    if (this.nextAt >= 0) {
      if (this.tick >= this.nextAt) {
        this.nextAt = -1;
        if (this.index + 1 >= this.steps.length) {
          this.say(LESSON_DONE_LINE, 1e9);
          this.finish();
          return;
        }
        this.index++;
        this.enter();
      }
      return;
    }
    if (this.resetAt >= 0) {
      if (this.tick >= this.resetAt) {
        this.resetAt = -1;
        this.setupFor(id);
        if (id === 'sprawl') this.shootAt = this.tick + 60;
      }
      return;
    }

    const target = id === 'jab' ? this.me.style.moves.j : id === 'heavy' ? this.me.style.moves.k : id === 'kick' ? this.me.style.moves.l : null;
    for (const e of events) {
      if (id === 'block' && e.type === 'block' && e.side === 1) this.count();
      if (target && e.side === 0 && (e.type === 'hit' || e.type === 'counter' || e.type === 'block') && this.lastStrike === target) this.count();
      if (id === 'sprawl' && e.type === 'sprawl' && e.side === 0) {
        this.count();
        if (this.nextAt < 0) this.resetAt = this.tick + 45;
      }
      if (id === 'sprawl' && e.type === 'whiff' && e.side === 1 && this.shootAt < 0) this.resetAt = this.tick + 40;
      if (id === 'sprawl' && e.type === 'takedown' && e.side === 1) {
        this.say(TOO_LATE, 150);
        this.resetAt = this.tick + RESET_TICKS;
      }
    }
    if (this.nextAt >= 0 || this.resetAt >= 0) return;

    switch (id) {
      case 'walkIn': if (this.dist <= 150) this.count(); break;
      case 'walkOut': if (this.dist >= 320) this.count(); break;
      case 'clinch': if (m.phase === 'clinch') this.count(); break;
      case 'breakClinch': if (m.phase === 'distance') this.count(); break;
      case 'takedown':
        if (m.phase === 'ground' && m.ground && !m.ground.pending) {
          if (m.ground.top === 0) this.count();
          else { this.say(WRONG, 120); this.resetAt = this.tick + RESET_TICKS; }
        }
        break;
      case 'standUp': if (m.phase === 'distance') this.count(); break;
    }
    if (this.nextAt < 0 && this.resetAt < 0 && !this.def().phases.includes(m.phase)) {
      this.say(WRONG, 120);
      this.resetAt = this.tick + RESET_TICKS;
    }
    if (this.nextAt < 0 && this.tick - this.quietSince >= REPEAT_TICKS) {
      this.quietSince = this.tick;
      this.say(this.def().line, 200);
    }
  }

  protected quality(): number {
    return 1;
  }
}

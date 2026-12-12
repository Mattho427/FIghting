import type { Intent } from '../core/input';
import { stars, type DrillResult } from '../drills/types';

export type FitnessKind = 'lift' | 'run';
export type Judge = 'good' | 'bad';
type Key = 'left' | 'right' | 'light';

/** Ticks vor dem ersten Takt (Bodo zählt an). */
export const FITNESS_INTRO = 90;
/** Nach dem letzten Takt noch kurz stehen bleiben, bevor das Ergebnis kommt. */
const OUTRO = 30;

const LIFT = { reps: 12, gapStart: 70, gapEnd: 45, window: 8 };
const RUN = { ticks: 1200, gapStart: 24, gapEnd: 14, window: 5 };

/** Ein Taktspiel im Studio: Hantel (J auf „Hoch!“) oder Laufband (A D bzw. ← → abwechselnd). */
export interface FitnessSession {
  readonly kind: FitnessKind;
  tick: number;
  done: boolean;
  good: number;
  bad: number;
  readonly beats: number[];
  lastJudge: Judge | null;
  lastJudgeAt: number;
  step(i: Intent): void;
  result(): DrillResult;
  /** Tick des nächsten offenen Takts (null, wenn keiner mehr kommt). */
  nextBeat(): number | null;
  /** Welche Taste der nächste offene Takt verlangt. */
  expected(): Key;
}

function liftBeats(): number[] {
  const out = [FITNESS_INTRO];
  for (let k = 0; k < LIFT.reps - 1; k++) {
    out.push(out[k] + Math.round(LIFT.gapStart + ((LIFT.gapEnd - LIFT.gapStart) * k) / (LIFT.reps - 2)));
  }
  return out;
}

function runBeats(): number[] {
  const out = [FITNESS_INTRO];
  for (;;) {
    const last = out[out.length - 1];
    const frac = (last - FITNESS_INTRO) / RUN.ticks;
    const next = last + Math.round(RUN.gapStart + (RUN.gapEnd - RUN.gapStart) * frac);
    if (next > FITNESS_INTRO + RUN.ticks) return out;
    out.push(next);
  }
}

class Session implements FitnessSession {
  tick = 0;
  done = false;
  good = 0;
  bad = 0;
  lastJudge: Judge | null = null;
  lastJudgeAt = -999;
  readonly beats: number[];
  private readonly window: number;
  /** Index des ersten noch offenen Takts. */
  private open = 0;
  private misses = 0;
  private extras = 0;

  constructor(readonly kind: FitnessKind) {
    this.beats = kind === 'lift' ? liftBeats() : runBeats();
    this.window = kind === 'lift' ? LIFT.window : RUN.window;
  }

  nextBeat(): number | null {
    return this.open < this.beats.length ? this.beats[this.open] : null;
  }

  expected(): Key {
    if (this.kind === 'lift') return 'light';
    return this.open % 2 === 0 ? 'left' : 'right';
  }

  private judge(j: Judge): void {
    if (j === 'good') this.good++;
    else this.bad++;
    this.lastJudge = j;
    this.lastJudgeAt = this.tick;
  }

  step(i: Intent): void {
    if (this.done) return;
    this.tick++;
    const keys: Key[] = this.kind === 'lift' ? ['light'] : ['left', 'right'];
    for (const k of keys) {
      if (!i.pressed[k]) continue;
      const b = this.nextBeat();
      if (b !== null && Math.abs(this.tick - b) <= this.window && k === this.expected()) {
        this.open++;
        this.judge('good');
      } else {
        this.extras++;
        this.judge('bad');
      }
    }
    // Takte, deren Fenster ohne Treffer verstrichen ist
    while (this.open < this.beats.length && this.beats[this.open] + this.window < this.tick) {
      this.open++;
      this.misses++;
      this.judge('bad');
    }
    if (this.open >= this.beats.length && this.tick >= this.beats[this.beats.length - 1] + this.window + OUTRO) this.done = true;
  }

  result(): DrillResult {
    const q = Math.max(0, Math.min(1, (this.good - 0.5 * this.extras) / this.beats.length));
    return { quality: q, stars: stars(q), hits: this.good, misses: this.misses, extras: this.extras };
  }
}

/** Abstand der Takte, die bei tick anstehen; nach dem letzten Takt bleibt es beim letzten Abstand. */
export function beatGap(beats: readonly number[], tick: number): number {
  const i = beats.findIndex((v) => v >= tick);
  if (i === -1) return beats[beats.length - 1] - beats[beats.length - 2];
  const k = Math.max(1, i);
  return beats[k] - beats[k - 1];
}

export function createSession(kind: FitnessKind): FitnessSession {
  return new Session(kind);
}

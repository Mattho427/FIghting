import type { Cue } from '../audio/cues';
import { random, type Rng } from '../core/rng';
import { fightTally } from '../sim/tally';
import type { Match, Side } from '../sim/types';

/** Die Halle: Zurufe aus dem Publikum, Pfiffe bei Leerlauf, Brüllen im Schlagabtausch. Keine Kommentatoren. */

export const BORED = ['LANGWEILIG!', 'MACHT WAS!', 'BUUUH!', 'KÄMPFEN, NICHT TANZEN!', 'ICH WILL MEIN GELD ZURÜCK!'];
export const ROAR = ['JAAA!', 'WEITER, WEITER!', 'SCHLACHT!', 'GEBT ALLES!'];
export const DOWN = ['OHHH!', 'DAS SASS!', 'BLEIB UNTEN!'];
export const SLAM = ['AM BODEN!', 'RUNTER MIT IHM!'];
export const CUT = ['BLUT!'];
export const BODY = ['ZUM KÖRPER!', 'DER SASS IM BAUCH!'];
export const GENERAL = ['BEWEG DICH!', 'HÄNDE HOCH!', 'MACH IHN FERTIG!', 'KOMM SCHON!', 'NICHT NACHLASSEN!'];

/** Leerlauf, bis die Halle pfeift (5 s), und Abstand der nächsten Pfiffe (4 s). */
export const IDLE_TICKS = 300;
export const IDLE_REPEAT = 240;
/** Fenster für einen Schlagabtausch (2 s) und Ruhe danach (5 s). */
export const EXCHANGE_WINDOW = 120;
export const ROAR_COOLDOWN = 300;
export const MAX_SHOUTS = 3;
/** So lange steht ein Ruf (1,5 s). */
const SHOUT_LIFE = 90;
/** Allgemeiner Ruf alle 6–9 s, solange gekämpft wird (letzte Aktivität < 2 s her). */
const AMBIENT_MIN = 360;
const AMBIENT_SPREAD = 180;
const BUSY = 120;

export interface Shout {
  text: string;
  x: number;
  y: number;
  life: number;
  max: number;
}

export class Hall {
  private readonly rng: Rng;
  private _shouts: Shout[] = [];
  private idle = 0;
  private activity = -1;
  private lastPhase = '';
  private hits: { tick: number; side: Side }[] = [];
  private lastRoar = -Infinity;
  private ambientIn: number;
  private _roared = false;

  /** `fill`: wie voll die Halle ist (0..1); leer = still. */
  constructor(seed: number, private readonly fill: number) {
    this.rng = { seed: (seed * 7919 + 17) | 0 };
    this.ambientIn = AMBIENT_MIN + Math.floor(random(this.rng) * AMBIENT_SPREAD);
  }

  get shouts(): readonly Shout[] {
    return this._shouts;
  }

  /** Hat die Halle in diesem Tick gebrüllt? (Die vordere Reihe springt auf.) */
  get roared(): boolean {
    return this._roared;
  }

  /** Ein Simulations-Tick: Ereignisse und Zustand lesen, Rufe weiterzählen, Töne liefern. */
  step(m: Match): Cue[] {
    this._roared = false;
    for (const s of this._shouts) s.life--;
    this._shouts = this._shouts.filter((s) => s.life > 0);
    // leere Halle oder Kampf vorbei: still (der Jubel zum Ende kommt aus den Kampf-Tönen)
    if (this.fill <= 0 || m.result) return [];
    const out: Cue[] = [];
    // Leerlauf: nur im Abstand; ein neuer Schlag/Takedown-Versuch oder ein Phasenwechsel setzt zurück
    const t0 = fightTally(m, 0);
    const t1 = fightTally(m, 1);
    const act = t0.thrown + t1.thrown + t0.tdTry + t1.tdTry;
    const reset = m.phase !== 'distance' || (this.activity >= 0 && act !== this.activity) || (this.lastPhase !== '' && m.phase !== this.lastPhase);
    this.idle = reset ? 0 : this.idle + 1;
    this.activity = act;
    this.lastPhase = m.phase;
    if (this.idle >= IDLE_TICKS && (this.idle - IDLE_TICKS) % IDLE_REPEAT === 0) {
      out.push({ kind: 'whistle', power: 0.5 + 0.5 * this.fill, pan: 0 });
      this.shout(BORED, true);
    }
    // Schlagabtausch
    for (const e of m.events) if (e.type === 'hit' || e.type === 'counter') this.hits.push({ tick: m.tick, side: e.side ?? 0 });
    this.hits = this.hits.filter((h) => m.tick - h.tick < EXCHANGE_WINDOW);
    const a = this.hits.filter((h) => h.side === 0).length;
    const b = this.hits.length - a;
    if (a >= 2 && b >= 2 && a + b >= 5 && m.tick - this.lastRoar >= ROAR_COOLDOWN) {
      this.lastRoar = m.tick;
      this.hits = [];
      this._roared = true;
      out.push({ kind: 'roar', power: 0.6 + 0.4 * this.fill, pan: 0 });
      this.shout(ROAR, true);
    }
    // Rufe zu Ereignissen
    for (const e of m.events) {
      if (e.type === 'knockdown') this.shout(DOWN);
      else if (e.type === 'takedown' || e.type === 'throw') this.shout(SLAM);
      else if (e.type === 'cut') this.shout(CUT);
      else if (e.type === 'winded' || e.type === 'liverShot') this.shout(BODY);
    }
    // ab und zu ein allgemeiner Ruf, solange gekämpft wird
    const fighting = m.phase === 'distance' || m.phase === 'clinch' || m.phase === 'ground';
    if (fighting && --this.ambientIn <= 0) {
      this.ambientIn = AMBIENT_MIN + Math.floor(random(this.rng) * AMBIENT_SPREAD);
      if (this.idle < BUSY) this.shout(GENERAL);
    }
    return out;
  }

  /** Ein Ruf aus der Liste; ohne `sure` nur mit der Wahrscheinlichkeit der Füllung. */
  private shout(list: string[], sure = false): void {
    if (!sure && random(this.rng) >= this.fill) return;
    const text = list[Math.floor(random(this.rng) * list.length)];
    // über dem Publikum, die Uhr in der Mitte frei
    const r = random(this.rng);
    const x = r < 0.5 ? 100 + r * 2 * 420 : 760 + (r - 0.5) * 2 * 420;
    const y = 250 + random(this.rng) * 80;
    this._shouts.push({ text, x: Math.round(x), y: Math.round(y), life: SHOUT_LIFE, max: SHOUT_LIFE });
    if (this._shouts.length > MAX_SHOUTS) this._shouts.shift();
  }
}

import type { Intent } from '../core/input';
import { frames, setAction, spendStamina } from './fighter';
import type { Fighter, Match, MoveDef } from './types';

/** Halbe Ringtiefe (px): |z| bleibt immer darunter. */
export const RING_DEPTH = 44;
/** So weit neben der Blicklinie treffen gerade Schläge noch. */
export const LINE_STRAIGHT = 14;
/** So weit neben der Blicklinie treffen Bogenschläge noch. */
export const LINE_ARC = 44;
/** So weit neben der Blicklinie des Verteidigers hält seine Deckung noch. */
export const GUARD_LINE = 18;

export function clampZ(z: number): number {
  return Math.max(-RING_DEPTH, Math.min(RING_DEPTH, z));
}

/** Abstand in der Ringebene (links–rechts und Tiefe). */
export function planeDist(a: Fighter, b: Fighter): number {
  return Math.hypot(b.x - a.x, b.z - a.z);
}

/** Wie weit der Verteidiger neben der Linie steht, auf die der Angreifer schaut. */
export function offLine(att: Fighter, def: Fighter): number {
  return Math.abs(def.z - att.aim);
}

/** Wie weit neben der Linie ein Schlag noch trifft. */
export function lineFor(move: MoveDef): number {
  return move.arc ? LINE_ARC : LINE_STRAIGHT;
}

/** Wie schnell sich ein Kämpfer auf den Gegner eindreht (px Tiefe je Tick). */
export function turnRate(f: Fighter): number {
  return 1 + (f.style.stats.footwork / 100) * 1.5;
}

/** Wer schlägt, taumelt oder selbst zur Seite tritt, dreht sich nicht ein. */
function canTurn(f: Fighter): boolean {
  const k = f.action.kind;
  return k !== 'strike' && k !== 'hitstun' && k !== 'blockstun' && k !== 'stumble' && k !== 'sidestep';
}

/** Dreht die Blicklinie ein Stück auf den Gegner zu. */
export function turnToward(f: Fighter, opp: Fighter): void {
  if (!canTurn(f)) return;
  const d = opp.z - f.aim;
  const r = turnRate(f);
  f.aim += Math.max(-r, Math.min(r, d));
}

/** Beide auf eine gemeinsame Tiefe, Blick aufeinander (Clinch, Boden). */
export function alignDepth(m: Match, z: number): void {
  const c = clampZ(z);
  for (const f of m.fighters) {
    f.z = c;
    f.aim = c;
  }
}

/** Die mittlere Tiefe beider Kämpfer. */
export function meanDepth(m: Match): number {
  return (m.fighters[0].z + m.fighters[1].z) / 2;
}

/** Weg eines Seitschritts (px Tiefe) und seine Ausdauer. */
export const SIDESTEP = 36;
export const SIDESTEP_STAMINA = 3;

/** Leertaste gehalten und W neu gedrückt: +1 (nach hinten), mit S: −1 (nach vorn), sonst 0. */
export function wantsSidestep(i: Intent): 0 | 1 | -1 {
  if (!i.held.block) return 0;
  if (i.pressed.up && !i.pressed.down) return 1;
  if (i.pressed.down && !i.pressed.up) return -1;
  return 0;
}

export function startSidestep(f: Fighter, dir: 1 | -1): void {
  spendStamina(f, SIDESTEP_STAMINA);
  setAction(f, { kind: 'sidestep', dir, frame: 0, total: frames(f, 12) });
}

/** Ein Tick des Seitschritts; am Ende schaut man auf den Gegner. */
export function tickSidestep(f: Fighter, opp: Fighter): void {
  const a = f.action;
  if (a.kind !== 'sidestep') return;
  f.actionTicks++;
  a.frame++;
  f.z = clampZ(f.z + (a.dir * SIDESTEP) / a.total);
  if (a.frame >= a.total) {
    setAction(f, { kind: 'idle' });
    f.aim = opp.z;
  }
}

/** Tritt der Verteidiger gerade zur Seite? */
export function steppedAside(def: Fighter): boolean {
  return def.action.kind === 'sidestep';
}

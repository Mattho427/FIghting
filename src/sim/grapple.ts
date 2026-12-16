import { countTakedown, countThrow } from './tally';
import { alignDepth, planeDist } from './depth';
import type { Intent } from '../core/input';
import { random } from '../core/rng';
import { FENCE_GAP, arenaLeft, arenaRight, atEdge, venueOf } from './venue';
import {
  CLINCH_BREAK_HOLD, CLINCH_DISTANCE, CLINCH_IDLE_BREAK, GRAB_RANGE,
} from './constants';
import { frames, regenStamina, setAction, spendStamina, staminaFactor } from './fighter';
import { armRecover } from './fatigue';
import { enterGround } from './ground';
import { addPoints } from './scoring';
import { isActionable, resolveStrike, startStrike, tickAction } from './standup';
import type { Dir, Fighter, GrappleKind, Match, MoveDef, Side, TakedownDef } from './types';

const CLINCH_ENTRY_STARTUP = 10;
const CLINCH_ENTRY_LUNGE = 22;
const PULL_GUARD_STARTUP = 12;
const SEPARATE_AFTER_BREAK = 112;
/** Ab dieser Kontrolle hat der Führende die Innenposition. */
export const INSIDE = 50;
const PUMMEL_COOLDOWN = 12;
const PUMMEL_STAMINA = 2;
const OPENER_CONTROL = 20;
/** Je Tick geht die Kontrolle um diesen Anteil zur Mitte zurück. */
const CONTROL_DECAY = 0.004;
/** So weit wandert der Clinch je Tick in Richtung des Kontrollierten (Innenposition). */
const DRIVE_SPEED = 0.5;

/** Eigene Kontrolle im Clinch, −1..1 (0 ohne Clinch). */
export function controlOf(m: Match, side: Side): number {
  if (!m.clinch) return 0;
  const c = m.clinch.control / 100;
  return side === 0 ? c : -c;
}

export function sprawlWindow(def: Fighter): number {
  return 18 + (def.style.stats.tdDefense / 100) * 10;
}

/** Erfolgschance eines Takedowns. */
export function takedownChance(att: Fighter, def: Fighter, tdef: TakedownDef, defended: boolean, ctrl = 0, m?: Match): number {
  const skill = tdef.kind === 'throw' ? att.style.stats.throws : att.style.stats.takedown;
  const diff = skill - def.style.stats.tdDefense;
  const tired = staminaFactor(att) < 1 ? 0.15 : 0;
  // Käfig: wer mit dem Rücken am Gitter steht, kann nicht ausweichen
  const fence = m && atEdge(m, def, FENCE_GAP) ? venueOf(m).fenceTakedown : 0;
  if (defended) return Math.min(0.97, clamp(0.1 + diff / 200 - tired + 0.05 * ctrl, 0.03, 0.35) + fence);
  return Math.min(0.97, clamp(0.85 + diff / 250 - tired + 0.12 * ctrl, 0.45, 0.97) + fence);
}

/** Schaden eines geglückten Takedowns oder Wurfs; auf Beton (Parkhaus) mehr. */
export function takedownDamage(m: Match, td: TakedownDef): number {
  return td.damage * venueOf(m).slam;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

export function startGrapple(f: Fighter, grapple: GrappleKind): void {
  let td: TakedownDef | null = null;
  let startup: number;
  if (grapple === 'shoot') {
    td = f.style.grappling.shoot;
    startup = frames(f, td.startup);
    spendStamina(f, td.stamina);
  } else if (grapple === 'clinchTakedown') {
    td = f.style.grappling.clinchTakedown;
    startup = frames(f, td.startup);
    spendStamina(f, td.stamina);
  } else if (grapple === 'pullGuard') {
    startup = PULL_GUARD_STARTUP;
    spendStamina(f, 3);
  } else {
    startup = frames(f, CLINCH_ENTRY_STARTUP);
    spendStamina(f, 4);
  }
  setAction(f, { kind: 'grapple', grapple, td, frame: 0, startup });
}

/** Bringt beide in den Clinch; wer ihn eröffnet (`by`), beginnt mit etwas Kontrolle. */
export function enterClinch(m: Match, by?: Side): void {
  const [a, b] = m.fighters;
  const anchorX = clamp((a.x + b.x) / 2, arenaLeft(m) + CLINCH_DISTANCE, arenaRight(m) - CLINCH_DISTANCE);
  m.phase = 'clinch';
  const control = by === undefined ? 0 : by === 0 ? OPENER_CONTROL : -OPENER_CONTROL;
  m.clinch = { ticks: 0, idleTicks: 0, anchorX, control, pummelCd: [0, 0], pummelAt: [-1, -1], insideScored: [false, false] };
  placeInClinch(m);
  alignDepth(m, (a.z + b.z) / 2);
  for (const f of m.fighters) {
    setAction(f, { kind: 'idle' });
    f.awayTicks = 0;
    f.duckTicks = 0;
  }
  m.events.push({ type: 'clinch', x: anchorX, text: 'CLINCH' });
}

function placeInClinch(m: Match): void {
  const [a, b] = m.fighters;
  const left = a.x <= b.x ? a : b;
  const right = left === a ? b : a;
  const ax = m.clinch!.anchorX;
  left.x = ax - CLINCH_DISTANCE / 2;
  right.x = ax + CLINCH_DISTANCE / 2;
  left.facing = 1;
  right.facing = -1;
}

function exitToDistance(m: Match, spread: number): void {
  const ax = m.clinch?.anchorX ?? (m.fighters[0].x + m.fighters[1].x) / 2;
  const [a, b] = m.fighters;
  const left = a.facing === 1 ? a : b;
  const right = left === a ? b : a;
  let lx = ax - spread / 2;
  let rx = ax + spread / 2;
  const lo = arenaLeft(m);
  const hi = arenaRight(m);
  if (lx < lo) { rx += lo - lx; lx = lo; }
  if (rx > hi) { lx -= rx - hi; rx = hi; }
  left.x = lx;
  right.x = rx;
  m.phase = 'distance';
  m.clinch = null;
  for (const f of m.fighters) {
    if (f.action.kind !== 'stumble' && f.action.kind !== 'hitstun') setAction(f, { kind: 'idle' });
    f.awayTicks = 0;
  }
}

/**
 * I im Stand: wer dabei auf den Gegner zuläuft, schießt (Takedown), sonst greift man zum Clinch.
 * ↓+I bleibt als Zweitweg für den Shoot. Gibt true zurück, wenn ein Griff gestartet wurde.
 */
export function tryStartGrappleFromDistance(f: Fighter, i: Intent): boolean {
  if (!i.pressed.grab) return false;
  const toward = f.facing === 1 ? i.held.right && !i.held.left : i.held.left && !i.held.right;
  startGrapple(f, i.held.down || toward ? 'shoot' : 'clinchEntry');
  return true;
}

/** Bewegt laufende Griffe im Stand weiter und löst sie beim Kontakt auf. */
export function tickGrappleDistance(m: Match, f: Fighter): void {
  const a = f.action;
  if (a.kind !== 'grapple') return;
  f.actionTicks++;
  a.frame++;
  const lunge = a.grapple === 'shoot' ? a.td!.lunge : CLINCH_ENTRY_LUNGE;
  f.x += f.facing * (lunge / a.startup);
  if (a.frame < a.startup) return;
  if (m.phase !== 'distance') return;
  const def = m.fighters[1 - f.side];
  const dist = planeDist(f, def);
  if (a.grapple === 'clinchEntry') {
    if (dist <= GRAB_RANGE) enterClinch(m, f.side);
    else {
      setAction(f, { kind: 'stumble', frames: 12 });
      m.events.push({ type: 'whiff', side: f.side, x: f.x });
    }
    return;
  }
  // Shoot
  const td = a.td!;
  if (dist > td.range || def.action.kind === 'down') {
    setAction(f, { kind: 'stumble', frames: 24 });
    m.events.push({ type: 'whiff', side: f.side, x: f.x });
    return;
  }
  resolveTakedown(m, f, def, td);
}

function resolveTakedown(m: Match, att: Fighter, def: Fighter, td: TakedownDef): void {
  const defended = m.tick - def.blockPressedAt <= sprawlWindow(def);
  const p = takedownChance(att, def, td, defended, controlOf(m, att.side), m);
  const ok = random(m.rng) < p;
  countTakedown(m, att.side, ok);
  if (ok) {
    const top: Side = td.result.attackerTop ? att.side : def.side;
    const topFighter = m.fighters[top];
    const dir: Dir = (m.fighters[1 - top].x >= topFighter.x ? 1 : -1) as Dir;
    def.health = Math.max(0, def.health - takedownDamage(m, td));
    addPoints(m, att.side, 4, 'grapple');
    enterGround(m, top, td.result.position, top === att.side ? att.facing : dir);
    m.events.push({ type: td.kind === 'throw' ? 'throw' : 'takedown', side: att.side, x: m.ground!.anchorX, text: td.name.toUpperCase() + '!' });
  } else {
    addPoints(m, def.side, 1, 'grapple');
    spendStamina(att, 8);
    m.events.push({ type: 'sprawl', side: def.side, x: def.x, text: defended ? 'SPRAWL!' : 'ABGEWEHRT' });
    if (m.phase === 'clinch') setAction(att, { kind: 'stumble', frames: 20 });
    else setAction(att, { kind: 'stumble', frames: 36 });
  }
}

/**
 * Ticks, die man vom Gegner weg drücken muss; ein besserer Clinch-Kämpfer hält länger fest.
 * `ctrl`: eigene Kontrolle −1..1 – wer kontrolliert wird, kommt schwerer weg.
 */
export function clinchBreakHold(f: Fighter, opp: Fighter, ctrl = 0): number {
  const base = CLINCH_BREAK_HOLD + Math.max(0, opp.style.stats.clinch - f.style.stats.clinch) * 0.5;
  return base * (1 + 0.5 * Math.max(0, -ctrl)) * (1 - 0.3 * Math.max(0, ctrl));
}

/** Richtung Gegner getippt und frei: um die Innenposition kämpfen. Gibt true zurück, wenn gepummelt wurde. */
function tryPummel(m: Match, f: Fighter, i: Intent): boolean {
  const c = m.clinch!;
  const toward = f.facing === 1 ? i.pressed.right : i.pressed.left;
  if (!toward || c.pummelCd[f.side] > 0) return false;
  if (f.action.kind !== 'idle' && f.action.kind !== 'block') return false;
  const before = controlOf(m, f.side) * 100;
  const push = 14 * (0.6 + f.style.stats.clinch / 125) * staminaFactor(f);
  const sign = f.side === 0 ? 1 : -1;
  c.control = clamp(c.control + sign * push, -100, 100);
  c.pummelCd[f.side] = PUMMEL_COOLDOWN;
  c.pummelAt[f.side] = m.tick;
  spendStamina(f, PUMMEL_STAMINA);
  if (before < INSIDE && controlOf(m, f.side) * 100 >= INSIDE && !c.insideScored[f.side]) {
    // nur ein Punkt je echtem Umschwung: knapp über 50 halten bringt keine Punktserie
    c.insideScored[f.side] = true;
    addPoints(m, f.side, 1, 'grapple');
    m.events.push({ type: 'inside', side: f.side, x: c.anchorX, text: 'INNENPOSITION' });
  }
  return true;
}

/** Mit der Innenposition drückt man den Gegner Richtung Seile (bis an die Arenagrenze). */
function driveToRopes(m: Match): void {
  const c = m.clinch!;
  if (Math.abs(c.control) < INSIDE) return;
  const controlled = m.fighters[c.control > 0 ? 1 : 0];
  const back = -controlled.facing;
  c.anchorX = clamp(c.anchorX + back * DRIVE_SPEED, arenaLeft(m) + CLINCH_DISTANCE / 2, arenaRight(m) - CLINCH_DISTANCE / 2);
}

function clinchMult(m: Match, f: Fighter): number {
  return (0.6 + (f.style.stats.clinch / 100) * 0.8) * (1 + 0.35 * controlOf(m, f.side));
}

function clinchStrike(f: Fighter, i: Intent): MoveDef | null {
  const mv = f.style.moves;
  if (i.pressed.light) return mv.clinchJ;
  if (i.pressed.heavy) return mv.clinchK;
  if (i.pressed.kick) return mv.clinchL;
  return null;
}

export function stepClinch(m: Match, intents: [Intent, Intent]): void {
  const c = m.clinch!;
  c.ticks++;
  c.control *= 1 - CONTROL_DECAY;
  c.pummelCd = [Math.max(0, c.pummelCd[0] - 1), Math.max(0, c.pummelCd[1] - 1)];
  // der Gegner hat die Kontrolle bis zur Mitte zurückgeholt: die Innenposition zählt wieder
  if (c.control <= 0) c.insideScored[0] = false;
  if (c.control >= 0) c.insideScored[1] = false;
  let busy = false;
  for (const f of m.fighters) {
    const i = intents[f.side];
    if (m.phase !== 'clinch') break;
    if (!isActionable(f)) continue;
    // Griffkampf zählt nicht als Arbeit (der Ringrichter trennt trotzdem)
    if (tryPummel(m, f, i)) continue;
    const move = clinchStrike(f, i);
    if (move) {
      startStrike(f, move);
      countThrow(m, f.side);
      busy = true;
      continue;
    }
    if (i.pressed.grab) {
      if (i.held.down && f.style.grappling.canPullGuard) startGrapple(f, 'pullGuard');
      else startGrapple(f, 'clinchTakedown');
      busy = true;
      continue;
    }
    if (i.held.block) {
      if (f.action.kind !== 'block') setAction(f, { kind: 'block' });
    } else if (f.action.kind !== 'idle') setAction(f, { kind: 'idle' });
    // Lösen: ↑ halten oder vom Gegner weg halten
    const away = f.facing === 1 ? i.held.left && !i.held.right : i.held.right && !i.held.left;
    f.awayTicks = away || i.held.up ? f.awayTicks + 1 : 0;
    if (f.awayTicks >= clinchBreakHold(f, m.fighters[1 - f.side], controlOf(m, f.side))) {
      spendStamina(f, 6);
      exitToDistance(m, SEPARATE_AFTER_BREAK);
      m.events.push({ type: 'breakClinch', side: f.side, text: 'GELÖST' });
      return;
    }
  }
  // Aktionen weiterzählen und auflösen
  for (const f of m.fighters) {
    if (m.phase !== 'clinch') return;
    const a = f.action;
    if (a.kind === 'grapple') {
      f.actionTicks++;
      a.frame++;
      busy = true;
      if (a.frame >= a.startup) {
        const def = m.fighters[1 - f.side];
        if (a.grapple === 'pullGuard') {
          const top = def.side;
          enterGround(m, top, 'closedGuard', def.facing);
          m.events.push({ type: 'pullGuard', side: f.side, x: m.ground!.anchorX, text: 'GUARD GEZOGEN' });
          return;
        }
        resolveTakedown(m, f, def, a.td!);
      }
    } else {
      tickAction(f);
    }
  }
  if (m.phase !== 'clinch') return;
  const [f0, f1] = m.fighters;
  if (resolveStrike(m, f0, f1, clinchMult(m, f0), true)) busy = true;
  if (resolveStrike(m, f1, f0, clinchMult(m, f1), true)) busy = true;
  for (const f of m.fighters) {
    if (f.action.kind === 'strike') busy = true;
    if (f.action.kind === 'idle' || f.action.kind === 'block') regenStamina(f, 0.6);
    if (f.action.kind === 'idle') armRecover(f);
  }
  driveToRopes(m);
  placeInClinch(m);
  c.idleTicks = busy ? 0 : c.idleTicks + 1;
  if (c.idleTicks >= CLINCH_IDLE_BREAK) {
    exitToDistance(m, SEPARATE_AFTER_BREAK);
    m.events.push({ type: 'refBreak', text: 'RINGRICHTER: TRENNEN!' });
  }
}


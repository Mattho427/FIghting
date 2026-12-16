import type { Intent } from '../core/input';
import { armCost, armFrames, armHold, armPower, armRecover, armWhiff } from './fatigue';
import { ARENA_LEFT, ARENA_RIGHT, MIN_SEPARATION } from './constants';
import { ALARM_COOLDOWN, FENCE_GAP, ROLL_PERIOD, SHOVE_COOLDOWN, SHOVE_PX, arenaLeft, arenaRight, atEdge, venueOf } from './venue';
import { random } from '../core/rng';
import { applyHit } from './damage';
import { countThrow } from './tally';
import { frames, powerMult, regenStamina, setAction, spendStamina } from './fighter';
import { tickGrappleDistance, tryStartGrappleFromDistance } from './grapple';
import { GUARD_LINE, clampZ, lineFor, offLine, planeDist, startSidestep, steppedAside, tickSidestep, turnToward, wantsSidestep } from './depth';
import type { Dir, Fighter, Match, MoveDef } from './types';

/** Gehtempo; Beinschaden macht bis zu 35 % langsamer. */
export function walkSpeed(f: Fighter): number {
  return (1.6 + (f.style.stats.footwork / 100) * 1.6) * (1 - (0.35 * f.leg) / 100);
}

/** Steht `f` mit dem Rücken nah an der Arenagrenze (des Schauplatzes), der Gegner vor ihm? */
export function atRopes(f: Fighter, opp: Fighter, m?: Match): boolean {
  const lo = m ? arenaLeft(m) : ARENA_LEFT;
  const hi = m ? arenaRight(m) : ARENA_RIGHT;
  return (opp.x > f.x && f.x - lo <= 14) || (opp.x < f.x && hi - f.x <= 14);
}

/** Abklingzeiten der Ortsregeln, beim ersten Gebrauch angelegt. */
function venueClock(m: Match): { shove: [number, number]; alarm: number } {
  return (m.venueClock ??= { shove: [-1e9, -1e9], alarm: -1e9 });
}

export function duckFrames(f: Fighter): number {
  return Math.round(10 - (f.style.stats.headMovement / 100) * 7);
}

export function isActionable(f: Fighter): boolean {
  const k = f.action.kind;
  return k === 'idle' || k === 'walk' || k === 'block' || k === 'duck';
}

export function isDucking(f: Fighter): boolean {
  return f.action.kind === 'duck' && f.duckTicks >= duckFrames(f);
}

/** Wer zum Shoot abtaucht, ist tief: hohe Schläge gehen über ihn hinweg (Level Change). */
export function isLevelChanging(f: Fighter): boolean {
  return f.action.kind === 'grapple' && f.action.grapple === 'shoot' && f.action.frame >= 3;
}

/** Wählt den Schlag für die gedrückte Taste (mit ↓-Varianten). */
export function chooseStrike(f: Fighter, i: Intent): MoveDef | null {
  const mv = f.style.moves;
  if (i.pressed.light) return mv.j;
  if (i.pressed.heavy) return (i.held.down && mv.downK) || mv.k;
  if (i.pressed.kick) return (i.held.down && mv.downL) || mv.l;
  return null;
}

export function startStrike(f: Fighter, move: MoveDef): void {
  // schwere Arme: Faust und Ellbogen kommen langsamer
  const slow = armFrames(f, move);
  const startup = frames(f, move.startup * slow);
  const total = startup + move.active + frames(f, move.recovery * slow);
  spendStamina(f, move.stamina);
  armCost(f, move);
  setAction(f, { kind: 'strike', move, frame: 0, startup, total, connected: false });
}

/** Grundbewegung und Haltung aus der Eingabe (ohne Angriffe). */
export function applyStance(f: Fighter, i: Intent, opponent: Fighter): void {
  f.facing = (opponent.x >= f.x ? 1 : -1) as Dir;
  if (i.held.block) {
    if (f.action.kind !== 'block') setAction(f, { kind: 'block' });
    f.duckTicks = 0;
    return;
  }
  if (i.held.down) {
    if (f.action.kind !== 'duck') setAction(f, { kind: 'duck' });
    f.duckTicks++;
    spendStamina(f, 0.03);
    return;
  }
  f.duckTicks = 0;
  const dir = i.held.left === i.held.right ? 0 : i.held.left ? -1 : 1;
  if (dir === 0) {
    if (f.action.kind !== 'idle') setAction(f, { kind: 'idle' });
    return;
  }
  if (f.action.kind !== 'walk' || f.action.dir !== dir) setAction(f, { kind: 'walk', dir: dir as Dir });
  const back = dir !== f.facing;
  f.x += dir * walkSpeed(f) * (back ? 0.85 : 1);
  // wer auf den Gegner zugeht, schneidet den Winkel ab
  if (!back) {
    const step = 0.35 * walkSpeed(f);
    f.z = clampZ(f.z + Math.max(-step, Math.min(step, opponent.z - f.z)));
  }
}

/** Zählt laufende Aktionen weiter (Schläge, Betäubungen). */
export function tickAction(f: Fighter): void {
  f.actionTicks++;
  const a = f.action;
  switch (a.kind) {
    case 'strike':
      a.frame++;
      if (a.frame <= a.startup) f.x += f.facing * (a.move.lunge / a.startup);
      if (a.frame >= a.total) setAction(f, { kind: 'idle' });
      break;
    case 'hitstun':
    case 'blockstun':
    case 'stumble':
      a.frames--;
      if (a.frames <= 0) setAction(f, { kind: 'idle' });
      break;
    default:
      break;
  }
}

export function isVulnerable(f: Fighter): boolean {
  const a = f.action;
  if (a.kind === 'strike') return a.frame < a.startup || a.frame >= a.startup + a.move.active;
  return a.kind === 'grapple' || a.kind === 'stumble' || a.kind === 'pivot' || a.kind === 'sidestep';
}

/** Treffer in die Drehung eines Drehtritts wiegen schwerer. */
export const SPIN_HIT = 1.2;

/** Steckt der Kämpfer noch im Eindrehen eines Drehtritts? */
export function spinning(f: Fighter): boolean {
  const a = f.action;
  return a.kind === 'strike' && !!a.move.spin && a.frame < a.startup;
}

/** Dauer des Herausdrehens: gute Beinarbeit dreht schneller. */
export function pivotFrames(f: Fighter): number {
  return Math.round(22 - (f.style.stats.footwork / 100) * 8);
}

export const PIVOT_STAMINA = 6;
export const SWITCH_FRAMES = 10;

/** Offene Auslage (beide verschieden): Schlaghand und Tritte härter, Führhand schwächer. */
export function stanceMult(att: Fighter, def: Fighter, move: MoveDef): number {
  if (att.stance === def.stance) return 1;
  if (move === att.style.moves.j) return 0.9;
  if (move === att.style.moves.k || move.kind === 'kick') return 1.1;
  return 1;
}

/** So lange bleibt die Deckung offen, wenn man auf eine Finte hereinfällt. */
export const FEINT_OPEN = 24;

/** S + J: eine Führhand antäuschen. */
export function startFeint(f: Fighter): void {
  spendStamina(f, 2);
  setAction(f, { kind: 'feint', frame: 0, total: frames(f, 10) });
}

/** W: in den Seilen herausdrehen, sonst die Auslage wechseln (im Käfig gibt es kein Herausdrehen). */
function startFootwork(m: Match, f: Fighter, opp: Fighter): void {
  if (venueOf(m).pivot && atRopes(f, opp, m)) {
    spendStamina(f, PIVOT_STAMINA);
    setAction(f, { kind: 'pivot', frame: 0, total: pivotFrames(f) });
  } else {
    setAction(f, { kind: 'switch', frame: 0, total: SWITCH_FRAMES });
  }
}

/** Zählt Herausdrehen, Auslagenwechsel und Finte weiter und schließt sie ab. */
function tickFootwork(m: Match, f: Fighter, opp: Fighter): void {
  const a = f.action;
  if (a.kind !== 'pivot' && a.kind !== 'switch' && a.kind !== 'feint') return;
  f.actionTicks++;
  a.frame++;
  if (a.frame < a.total) return;
  setAction(f, { kind: 'idle' });
  if (a.kind === 'feint') {
    // getäuscht ist, wer während der Finte neu zu blocken, zu ducken oder zu schlagen begann
    const k = opp.action.kind;
    if ((k === 'block' || k === 'duck' || k === 'strike') && opp.actionTicks <= a.total) {
      opp.openUntil = m.tick + FEINT_OPEN;
      m.events.push({ type: 'feinted', side: f.side, x: opp.x, text: 'GETÄUSCHT!' });
    }
    return;
  }
  if (a.kind === 'switch') {
    f.stance = f.stance === 'ortho' ? 'south' : 'ortho';
    m.events.push({ type: 'stanceSwitch', side: f.side, x: f.x });
    return;
  }
  // auf die andere Seite des Gegners, mindestens 60 px von ihm weg
  const d = opp.x - f.x;
  const s = d === 0 ? f.facing : Math.sign(d);
  f.x = Math.max(arenaLeft(m), Math.min(arenaRight(m), opp.x + s * Math.max(Math.abs(d), 60)));
  f.facing = (opp.x >= f.x ? 1 : -1) as Dir;
  opp.facing = (f.x >= opp.x ? 1 : -1) as Dir;
  m.events.push({ type: 'pivot', side: f.side, x: f.x });
}

/** Prüft, ob ein laufender Schlag trifft. Gibt true zurück, wenn der Gegner getroffen wurde. */
export function resolveStrike(m: Match, attacker: Fighter, defender: Fighter, extraMult = 1, inClinch = false): boolean {
  const a = attacker.action;
  if (a.kind !== 'strike' || a.connected) return false;
  const activeEnd = a.startup + a.move.active;
  if (a.frame < a.startup || a.frame >= activeEnd) {
    if (a.frame === activeEnd) {
      a.connected = true;
      armWhiff(attacker, a.move);
      m.events.push({ type: 'whiff', side: attacker.side, x: attacker.x });
    }
    return false;
  }
  const dist = inClinch ? Math.abs(defender.x - attacker.x) : planeDist(attacker, defender);
  if (dist > a.move.reach) return false;
  a.connected = true;
  // neben der Blicklinie: gerade Schläge gehen vorbei, Bogenschläge erwischen noch
  if (!inClinch && offLine(attacker, defender) > lineFor(a.move)) {
    armWhiff(attacker, a.move);
    m.events.push({ type: 'whiff', side: attacker.side, x: defender.x, text: steppedAside(defender) ? 'SEITSCHRITT' : 'VORBEI' });
    return false;
  }
  // nach einer Finte offen: Block und Ducken schützen nicht, jeder Treffer ist ein Konter
  const open = m.tick < defender.openUntil;
  const ducking = !open && isDucking(defender);
  if (!open && (ducking || isLevelChanging(defender)) && a.move.height === 'high' && !inClinch) {
    armWhiff(attacker, a.move);
    m.events.push({ type: 'whiff', side: attacker.side, x: defender.x, text: 'AUSGEWICHEN' });
    return false;
  }
  const guarding = !open && (defender.action.kind === 'block' || defender.action.kind === 'blockstun');
  // aus der Flanke hält die Deckung nicht
  const flank = guarding && !inClinch && Math.abs(attacker.z - defender.aim) > GUARD_LINE;
  const blocked = guarding && !flank;
  const before = m.events.length;
  const counter = !blocked && (open || isVulnerable(defender));
  const stand = inClinch ? {} : { dist, ropes: atRopes(defender, attacker, m) };
  // Käfig: ein Knie gegen jemanden am Gitter geht voll durch
  const fence = a.move.kind === 'knee' && atEdge(m, defender, FENCE_GAP) ? venueOf(m).fenceKnee : 1;
  // Drehtritt: wer beim Eindrehen getroffen wird, zeigt kurz den Rücken
  const spin = !inClinch && spinning(defender) ? SPIN_HIT : 1;
  applyHit(m, attacker.side, a.move, powerMult(attacker) * armPower(attacker, a.move) * extraMult * fence * spin * stanceMult(attacker, defender, a.move), { blocked, counter, ducking, ...stand });
  if (flank) {
    const hit = m.events.slice(before).find((e) => e.type === 'hit' || e.type === 'counter');
    if (hit) hit.text = 'FLANKE!';
  }
  if (blocked) {
    setAction(defender, { kind: 'blockstun', frames: a.move.blockstun });
    spendStamina(defender, a.move.stamina * 0.4);
    if (!inClinch) defender.x += attacker.facing * 4;
  } else {
    setAction(defender, { kind: 'hitstun', frames: a.move.hitstun, heavy: a.move.daze >= 12 });
    if (!inClinch) defender.x += attacker.facing * (6 + (a.move.push ?? 0));
  }
  if (!inClinch) carCheck(m, defender);
  return true;
}

/** Parkhaus: wer gegen ein Auto gedrückt wird, verliert Luft; die Alarmanlage heult höchstens alle 90 Ticks. */
function carCheck(m: Match, f: Fighter): void {
  const v = venueOf(m);
  if (v.carStamina <= 0 || (f.x > v.left && f.x < v.right)) return;
  f.stamina = Math.max(0, f.stamina - v.carStamina);
  const clock = venueClock(m);
  if (m.tick - clock.alarm < ALARM_COOLDOWN) return;
  clock.alarm = m.tick;
  m.events.push({ type: 'carAlarm', side: f.side, x: f.x, text: 'ALARMANLAGE!' });
}

/** Dach: ein Tritt rutscht auf dem nassen Boden weg (gute Beinarbeit hält besser). */
function slips(m: Match, f: Fighter, move: MoveDef): boolean {
  const v = venueOf(m);
  if (v.slip <= 0 || move.kind !== 'kick') return false;
  return random(m.rng) < v.slip * (1 - f.style.stats.footwork / 200);
}

/** Lagerhalle: am Rand schubst die Menge zurück in die Mitte. */
function crowdShove(m: Match, f: Fighter): void {
  const v = venueOf(m);
  if (!v.shove || !atEdge(m, f, 10)) return;
  const k = f.action.kind;
  if (k === 'strike' || k === 'grapple') return;
  const clock = venueClock(m);
  if (m.tick - clock.shove[f.side] < SHOVE_COOLDOWN) return;
  clock.shove[f.side] = m.tick;
  f.x += f.x - v.left <= 10 ? SHOVE_PX : -SHOVE_PX;
  setAction(f, { kind: 'stumble', frames: 12 });
  m.events.push({ type: 'shove', side: f.side, x: f.x, text: 'ZURÜCK REIN!' });
}

/** Schiffsbauch: der Boden schwankt beide gleich weit. */
function shipRoll(m: Match): void {
  const roll = venueOf(m).roll;
  if (roll <= 0) return;
  const dx = roll * Math.sin((2 * Math.PI * m.tick) / ROLL_PERIOD);
  for (const f of m.fighters) f.x += dx;
}

/** Hält Abstand und Arenagrenzen ein, ohne dass die Kämpfer die Seiten tauschen. */
export function separate(m: Match, minDist = MIN_SEPARATION): void {
  const [a, b] = m.fighters;
  const left = a.facing === 1 ? a : b;
  const right = left === a ? b : a;
  if (right.x - left.x < minDist) {
    const mid = (left.x + right.x) / 2;
    left.x = mid - minDist / 2;
    right.x = mid + minDist / 2;
  }
  const lo = arenaLeft(m);
  const hi = arenaRight(m);
  if (left.x < lo) {
    left.x = lo;
    right.x = Math.max(right.x, left.x + minDist);
  }
  if (right.x > hi) {
    right.x = hi;
    left.x = Math.min(left.x, right.x - minDist);
  }
}

export function stepDistance(m: Match, intents: [Intent, Intent]): void {
  const [f0, f1] = m.fighters;
  const fs = [f0, f1];
  // Eingaben verarbeiten
  for (const f of fs) {
    const opp = fs[1 - f.side];
    const i = intents[f.side];
    if (isActionable(f)) {
      f.facing = (opp.x >= f.x ? 1 : -1) as Dir;
      // Leertaste + W/S: Seitschritt (vor dem Auslagenwechsel, damit W mit Leertaste nicht wechselt)
      const step = wantsSidestep(i);
      if (step !== 0) {
        startSidestep(f, step);
        m.events.push({ type: 'sidestep', side: f.side, x: f.x });
        continue;
      }
      if (i.pressed.up) {
        startFootwork(m, f, opp);
        continue;
      }
      if (i.pressed.light && i.held.down) {
        startFeint(f);
        continue;
      }
      if (tryStartGrappleFromDistance(f, i)) continue;
      const move = chooseStrike(f, i);
      if (move && slips(m, f, move)) {
        setAction(f, { kind: 'stumble', frames: 30 });
        m.events.push({ type: 'slip', side: f.side, x: f.x, text: 'AUSGERUTSCHT!' });
      } else if (move) {
        f.facing = (opp.x >= f.x ? 1 : -1) as Dir;
        startStrike(f, move);
        countThrow(m, f.side);
      } else {
        applyStance(f, i, opp);
      }
    }
  }
  // Aktionen weiterzählen (Griffe können die Phase wechseln)
  for (const f of fs) {
    if (f.action.kind === 'grapple') tickGrappleDistance(m, f);
    else if (f.action.kind === 'pivot' || f.action.kind === 'switch' || f.action.kind === 'feint') tickFootwork(m, f, fs[1 - f.side]);
    else if (f.action.kind === 'sidestep') tickSidestep(f, fs[1 - f.side]);
    else tickAction(f);
    if (m.phase !== 'distance') return;
  }
  // Treffer gleichzeitig auflösen
  resolveStrike(m, f0, f1);
  resolveStrike(m, f1, f0);
  // Ausdauer
  for (const f of fs) {
    const k = f.action.kind;
    // in den Seilen erholt man sich nur halb so schnell
    const ropes = atRopes(f, fs[1 - f.side], m) ? 0.5 : 1;
    if (k === 'idle' || k === 'walk') regenStamina(f, ropes);
    else if (k === 'block' || k === 'duck' || k === 'blockstun') regenStamina(f, 0.4 * ropes);
    // Arme: Deckung oben halten kostet, Leerlauf erholt
    if (k === 'block' || k === 'blockstun') armHold(f);
    else if (k !== 'strike') armRecover(f);
  }
  // Ortsregeln: Menge am Rand, schwankender Boden
  for (const f of fs) crowdShove(m, f);
  shipRoll(m);
  separate(m);
  // Tiefe: im Ring bleiben, auf den Gegner eindrehen
  for (const f of fs) f.z = clampZ(f.z);
  turnToward(f0, f1);
  turnToward(f1, f0);
}

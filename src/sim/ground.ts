import { arenaLeft, arenaRight } from './venue';
import { alignDepth } from './depth';
import type { Intent } from '../core/input';
import { random } from '../core/rng';
import {
  ARENA_LEFT, ARENA_RIGHT, DEFEND_LOCKOUT, GROUND_COOLDOWN, GROUND_IDLE_STANDUP,
} from './constants';
import { applyHit } from './damage';
import { powerMult, regenStamina, setAction, spendStamina, staminaFactor } from './fighter';
import { armCost, armPower, armRecover } from './fatigue';
import { countThrow } from './tally';
import { addPoints } from './scoring';
import type {
  Dir, Fighter, GroundActionKind, GroundPosition, GroundState, Match, MoveDef, PendingAction, Side, SideKey, SubFamily, SubmissionId,
} from './types';

export const GROUND_MARGIN = 60;
const STANDUP_SPREAD = 140;
/** So schnell läuft das Gewicht ohne Arbeit zum Grundwert der Position (je Tick). */
const WEIGHT_SETTLE = 0.3;
const WEIGHT_RATE = 0.9;
const WEIGHT_STAMINA = 0.02;
const MIN_WINDOW = 12;

/** Eigener Vorteil am Boden −1..1: oben aus dem Druck, unten aus dem Raum. */
export function advantageOf(g: GroundState, side: Side): number {
  const w = g.weight / 100;
  return g.top === side ? w : -w;
}

export interface PositionDef {
  /** Grundwert des Gewichts: dorthin läuft es ohne Arbeit (Guard: unten hat die Haltung). */
  settle: number;
  name: string;
  advance: GroundPosition | null;
  sweep: GroundPosition | null;
  escape: GroundPosition | null;
  escapeReverses: boolean;
  topSub: SubmissionId | null;
  bottomSub: SubmissionId | null;
  bottomSubAlt: SubmissionId | null;
  strikeTop: number;
  strikeBottom: number;
  topCanStand: boolean;
  bottomCanStand: boolean;
  points: number;
}

export const POSITIONS: Record<GroundPosition, PositionDef> = {
  closedGuard: {
    settle: -30,
    name: 'Geschlossene Guard', advance: 'halfGuard', sweep: 'mount', escape: null, escapeReverses: false,
    topSub: null, bottomSub: 'triangle', bottomSubAlt: 'armbarGuard',
    strikeTop: 0.6, strikeBottom: 0.3, topCanStand: true, bottomCanStand: true, points: 0,
  },
  halfGuard: {
    settle: -10,
    name: 'Half Guard', advance: 'sideControl', sweep: 'halfGuard', escape: 'closedGuard', escapeReverses: false,
    topSub: null, bottomSub: 'kimuraHalf', bottomSubAlt: null,
    strikeTop: 0.8, strikeBottom: 0.3, topCanStand: true, bottomCanStand: true, points: 0,
  },
  sideControl: {
    settle: 20,
    name: 'Side Control', advance: 'mount', sweep: null, escape: 'halfGuard', escapeReverses: false,
    topSub: 'kimura', bottomSub: null, bottomSubAlt: null,
    strikeTop: 1.0, strikeBottom: 0.2, topCanStand: true, bottomCanStand: false, points: 2,
  },
  mount: {
    settle: 30,
    name: 'Mount', advance: 'backControl', sweep: null, escape: 'halfGuard', escapeReverses: false,
    topSub: 'armbar', bottomSub: null, bottomSubAlt: null,
    strikeTop: 1.4, strikeBottom: 0.1, topCanStand: true, bottomCanStand: false, points: 3,
  },
  backControl: {
    settle: 30,
    name: 'Back Control', advance: null, sweep: null, escape: 'closedGuard', escapeReverses: true,
    topSub: 'rnc', bottomSub: null, bottomSubAlt: null,
    strikeTop: 1.1, strikeBottom: 0, topCanStand: true, bottomCanStand: false, points: 3,
  },
};

const GROUND_LIGHT: MoveDef = {
  id: 'gnpLight', name: 'Schlag am Boden', kind: 'punch', height: 'high', startup: 8, active: 1, recovery: 10,
  reach: 999, damage: 5, daze: 6, stamina: 2, hitstun: 0, blockstun: 0, lunge: 0, anim: 'gnpLight',
};
const GROUND_HEAVY: MoveDef = {
  id: 'gnpHeavy', name: 'Harter Schlag am Boden', kind: 'punch', height: 'high', startup: 20, active: 1, recovery: 14,
  reach: 999, damage: 11, daze: 14, stamina: 5, hitstun: 0, blockstun: 0, lunge: 0, anim: 'gnpHeavy',
};

export function clampAnchor(x: number, m?: Match): number {
  const lo = m ? arenaLeft(m) : ARENA_LEFT;
  const hi = m ? arenaRight(m) : ARENA_RIGHT;
  return Math.min(hi - GROUND_MARGIN, Math.max(lo + GROUND_MARGIN, x));
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/** Bringt den Kampf auf den Boden. `top` liegt oben und blickt in Richtung `dir`. */
export function enterGround(m: Match, top: Side, position: GroundPosition, dir: Dir): void {
  const anchorX = clampAnchor((m.fighters[0].x + m.fighters[1].x) / 2, m);
  m.phase = 'ground';
  m.clinch = null;
  m.knockdown = null;
  m.submission = null;
  m.ground = {
    position, top, anchorX, dir,
    pending: null, strike: null,
    cooldown: [GROUND_COOLDOWN, GROUND_COOLDOWN],
    idleTicks: 0,
    changedAt: m.tick,
    weight: POSITIONS[position].settle,
  };
  alignDepth(m, (m.fighters[0].z + m.fighters[1].z) / 2);
  for (const f of m.fighters) {
    f.x = anchorX;
    f.awayTicks = 0;
    f.duckTicks = 0;
    setAction(f, { kind: 'ground' });
  }
}

/** Beendet den Bodenkampf: beide stehen mit Abstand auf. */
export function standUp(m: Match): void {
  const g = m.ground!;
  const top = m.fighters[g.top];
  const bottom = m.fighters[1 - g.top];
  let tx = g.anchorX - g.dir * (STANDUP_SPREAD / 2);
  let bx = g.anchorX + g.dir * (STANDUP_SPREAD / 2);
  const lo = Math.min(tx, bx);
  const hi = Math.max(tx, bx);
  const left = arenaLeft(m);
  const right = arenaRight(m);
  const shift = lo < left ? left - lo : hi > right ? right - hi : 0;
  tx += shift;
  bx += shift;
  top.x = tx;
  bottom.x = bx;
  top.facing = (bx >= tx ? 1 : -1) as Dir;
  bottom.facing = (-top.facing) as Dir;
  m.phase = 'distance';
  m.ground = null;
  m.submission = null;
  for (const f of m.fighters) setAction(f, { kind: 'idle' });
}

export function roleOf(g: GroundState, side: Side): 'top' | 'bottom' {
  return g.top === side ? 'top' : 'bottom';
}

/** Welche Duell-Aktion löst die Eingabe aus? */
/** Welche Submission gehört zu welcher lernbaren Technik. */
export const SUB_FAMILY: Record<SubmissionId, SubFamily> = {
  armbar: 'armbar', armbarGuard: 'armbar', triangle: 'triangle', kimura: 'kimura', kimuraHalf: 'kimura', rnc: 'rnc',
};

/** Submission, die f in dieser Lage ansetzen kann (nur gelernte), sonst null. */
export function availableSub(f: Fighter, position: GroundPosition, top: boolean, alt: boolean): SubmissionId | null {
  const pos = POSITIONS[position];
  const knows = (s: SubmissionId | null) => (s && f.style.submissions.includes(SUB_FAMILY[s]) ? s : null);
  if (top) return knows(pos.topSub);
  return (alt ? knows(pos.bottomSubAlt) : null) ?? knows(pos.bottomSub);
}

export function groundActionFor(g: GroundState, f: Fighter, i: Intent): { kind: GroundActionKind; sub?: SubmissionId } | null {
  const pos = POSITIONS[g.position];
  const top = g.top === f.side;
  // ↑ tippen (oder ↑+I) heißt aufstehen
  if (i.pressed.up || (i.pressed.grab && i.held.up)) {
    return (top ? pos.topCanStand : pos.bottomCanStand) ? { kind: 'standup' } : null;
  }
  if (i.pressed.grab) {
    if (top) return pos.advance ? { kind: 'advance' } : null;
    if (i.held.down && pos.escape) return { kind: 'escape' };
    if (pos.sweep) return { kind: 'sweep' };
    if (pos.escape) return { kind: 'escape' };
    return null;
  }
  if (i.pressed.kick) {
    const sub = availableSub(f, g.position, top, i.held.down);
    return sub ? { kind: 'submission', sub } : null;
  }
  return null;
}

function skills(kind: GroundActionKind, att: Fighter, def: Fighter, attIsTop: boolean): [number, number] {
  const a = att.style.stats;
  const d = def.style.stats;
  switch (kind) {
    case 'advance':
    case 'sweep':
      return [a.groundOffense, d.groundDefense];
    case 'escape':
      return [a.groundDefense, d.groundOffense];
    case 'standup':
      // Von oben aufzustehen ist leicht, von unten schwer
      return [attIsTop ? 60 + a.tdDefense * 0.4 : (a.groundDefense + a.tdDefense) / 2 + 15, d.groundOffense];
    case 'submission':
      return [a.submissions, d.groundDefense];
  }
}

/** Ab diesem Frame einer laufenden Aktion zählt die Leertaste des Gegners als Abwehr. */
export function defenseZoneStart(window: number): number {
  return Math.ceil(window * 0.5);
}

/** Zeitfenster einer Duell-Aktion; mit Vorteil (`adv` > 0) schneller, dem Gegner bleibt weniger Zeit. */
export function actionWindow(kind: GroundActionKind, att: Fighter, def: Fighter, attIsTop: boolean, adv = 0): number {
  const [as, ds] = skills(kind, att, def, attIsTop);
  const base = clamp(26 + ((ds - as) / 100) * 14, 14, 40);
  return Math.max(MIN_WINDOW, Math.round(base * (1 - 0.25 * Math.max(0, adv))));
}

/** Erfolgschance einer Duell-Aktion; `adv`: eigener Vorteil aus dem Gewicht (−1..1). */
export function groundSuccessChance(kind: GroundActionKind, att: Fighter, def: Fighter, defended: boolean, attIsTop: boolean, adv = 0): number {
  const [as, ds] = skills(kind, att, def, attIsTop);
  const tired = staminaFactor(att) < 1 ? 0.15 : 0;
  if (defended) return clamp(0.05 + (as - ds) / 250 - tired + 0.1 * adv, 0.02, 0.35);
  return clamp(0.66 + (as - ds) / 300 - tired + 0.3 * adv, 0.3, 0.98);
}

/** A oder D gehalten: oben Druck aufbauen, unten Raum schaffen. Ohne Arbeit läuft das Gewicht zum Grundwert. */
function shiftWeight(m: Match, intents: [Intent, Intent]): [boolean, boolean] {
  const g = m.ground!;
  const working: [boolean, boolean] = [false, false];
  let delta = 0;
  for (const f of m.fighters) {
    const i = intents[f.side];
    if (!i.held.left && !i.held.right) continue;
    if ((g.pending && g.pending.by === f.side) || (g.strike && g.strike.by === f.side)) continue;
    working[f.side] = true;
    const top = g.top === f.side;
    const stat = top ? f.style.stats.groundOffense : f.style.stats.groundDefense;
    delta += (top ? 1 : -1) * WEIGHT_RATE * (0.5 + stat / 100);
    spendStamina(f, WEIGHT_STAMINA);
  }
  if (working[0] || working[1]) g.weight = clamp(g.weight + delta, -100, 100);
  else {
    const settle = POSITIONS[g.position].settle;
    const d = settle - g.weight;
    g.weight = Math.abs(d) <= WEIGHT_SETTLE ? settle : g.weight + Math.sign(d) * WEIGHT_SETTLE;
  }
  return working;
}

function sideKey(i: Intent): SideKey | 'none' {
  if (i.held.left && !i.held.right) return 'left';
  if (i.held.right && !i.held.left) return 'right';
  return 'none';
}

export const ACTION_NAMES: Record<GroundActionKind, string> = {
  advance: 'PASS', sweep: 'SWEEP', escape: 'BEFREIEN', standup: 'AUFSTEHEN', submission: 'SUBMISSION',
};

/** Hook für Submissions (wird von submission.ts gesetzt, vermeidet Import-Zyklus). */
export const groundHooks: { startSubmission: (m: Match, attacker: Side, id: SubmissionId) => void } = {
  startSubmission: () => {},
};

function resolvePending(m: Match, p: PendingAction): void {
  const g = m.ground!;
  const att = m.fighters[p.by];
  const def = m.fighters[1 - p.by];
  const defended = p.defense === 'ok';
  const ok = random(m.rng) < groundSuccessChance(p.kind, att, def, defended, g.top === p.by, advantageOf(g, p.by));
  g.pending = null;
  g.cooldown = [GROUND_COOLDOWN, GROUND_COOLDOWN];
  g.idleTicks = 0;
  if (!ok) {
    spendStamina(att, 4);
    m.events.push({ type: 'defended', side: def.side, x: g.anchorX, text: defended ? 'ABGEWEHRT!' : 'GEHALTEN' });
    return;
  }
  const pos = POSITIONS[g.position];
  switch (p.kind) {
    case 'advance': {
      g.position = pos.advance!;
      g.changedAt = m.tick;
      g.weight = POSITIONS[g.position].settle;
      addPoints(m, p.by, POSITIONS[g.position].points, 'grapple');
      m.events.push({ type: 'position', side: p.by, x: g.anchorX, text: POSITIONS[g.position].name.toUpperCase() });
      break;
    }
    case 'sweep': {
      g.position = pos.sweep!;
      g.top = p.by;
      g.dir = (-g.dir) as Dir;
      g.changedAt = m.tick;
      g.weight = POSITIONS[g.position].settle;
      addPoints(m, p.by, 3, 'grapple');
      m.events.push({ type: 'sweep', side: p.by, x: g.anchorX, text: 'SWEEP!' });
      break;
    }
    case 'escape': {
      g.position = pos.escape!;
      if (pos.escapeReverses) {
        g.top = p.by;
        g.dir = (-g.dir) as Dir;
      }
      g.changedAt = m.tick;
      g.weight = POSITIONS[g.position].settle;
      m.events.push({ type: 'escape', side: p.by, x: g.anchorX, text: 'BEFREIT!' });
      break;
    }
    case 'standup': {
      m.events.push({ type: 'standup', side: p.by, x: g.anchorX, text: 'AUFGESTANDEN' });
      standUp(m);
      break;
    }
    case 'submission': {
      addPoints(m, p.by, 2, 'grapple');
      groundHooks.startSubmission(m, p.by, p.sub!);
      break;
    }
  }
}

export function stepGround(m: Match, intents: [Intent, Intent]): void {
  const g = m.ground!;
  let activity = false;
  g.cooldown = [Math.max(0, g.cooldown[0] - 1), Math.max(0, g.cooldown[1] - 1)];
  // Gewicht verlagern zählt nicht als Arbeit (der Ringrichter holt trotzdem hoch)
  shiftWeight(m, intents);

  // Abwehr gegen laufende Aktion (nur Timing: Leertaste in der Zone) bzw. Anti-Hämmern
  for (const f of m.fighters) {
    const i = intents[f.side];
    if (!i.pressed.block || f.defendLockout > 0) continue;
    const p = g.pending;
    if (p && p.by !== f.side) {
      if (p.defense === null) p.defense = p.frame >= defenseZoneStart(p.window) ? 'ok' : 'early';
    } else if (!(g.strike && g.strike.by !== f.side)) {
      // Decken gegen einen laufenden Bodenschlag ist erlaubt, sonst sperrt die Leertaste kurz
      f.defendLockout = DEFEND_LOCKOUT;
    }
  }

  // Neue Aktionen
  if (!g.pending && !g.strike) {
    const starts: { side: Side; kind: GroundActionKind; sub?: SubmissionId; key: SideKey | 'none' }[] = [];
    const strikes: { side: Side; heavy: boolean }[] = [];
    for (const f of m.fighters) {
      if (g.cooldown[f.side] > 0) continue;
      const i = intents[f.side];
      const act = groundActionFor(g, f, i);
      if (act) {
        starts.push({ side: f.side, ...act, key: sideKey(i) });
        continue;
      }
      if (i.pressed.light || i.pressed.heavy) {
        const mult = g.top === f.side ? POSITIONS[g.position].strikeTop : POSITIONS[g.position].strikeBottom;
        if (mult > 0) strikes.push({ side: f.side, heavy: i.pressed.heavy });
      }
    }
    if (starts.length > 0) {
      const s = starts.length === 1 ? starts[0] : starts[random(m.rng) < 0.5 ? 0 : 1];
      const att = m.fighters[s.side];
      const def = m.fighters[1 - s.side];
      // Richtung nur fürs Bild; kein Zufall, damit die Würfel der Simulation unberührt bleiben
      const dirKey: SideKey = s.key === 'none' ? (m.tick % 2 === 0 ? 'left' : 'right') : s.key;
      spendStamina(att, 6);
      g.pending = {
        by: s.side, kind: s.kind, sub: s.sub, dirKey, frame: 0,
        window: actionWindow(s.kind, att, def, g.top === s.side, advantageOf(g, s.side)), defense: null,
      };
      activity = true;
      m.events.push({ type: 'groundAction', side: s.side, x: g.anchorX, text: ACTION_NAMES[s.kind] });
    } else if (strikes.length > 0) {
      const s = strikes.length === 1 ? strikes[0] : strikes[random(m.rng) < 0.5 ? 0 : 1];
      const move = s.heavy ? GROUND_HEAVY : GROUND_LIGHT;
      spendStamina(m.fighters[s.side], move.stamina);
      armCost(m.fighters[s.side], move);
      countThrow(m, s.side);
      g.strike = { by: s.side, heavy: s.heavy, frame: 0, startup: move.startup };
      activity = true;
    }
  }

  // Laufender Bodenschlag
  if (g.strike) {
    const st = g.strike;
    st.frame++;
    if (st.frame === st.startup) {
      const att = m.fighters[st.by];
      const def = m.fighters[1 - st.by];
      const pos = POSITIONS[g.position];
      const mult = (g.top === st.by ? pos.strikeTop : pos.strikeBottom) * powerMult(att) * (1 + 0.3 * advantageOf(g, st.by)) * armPower(att, st.heavy ? GROUND_HEAVY : GROUND_LIGHT);
      const move = st.heavy ? GROUND_HEAVY : GROUND_LIGHT;
      applyHit(m, st.by, move, mult, { blocked: intents[def.side].held.block, counter: false });
      activity = true;
    }
    const move = st.heavy ? GROUND_HEAVY : GROUND_LIGHT;
    if (st.frame >= st.startup + move.recovery) {
      g.strike = null;
      g.cooldown[st.by] = Math.max(g.cooldown[st.by], 4);
    }
  }

  // Laufende Duell-Aktion
  if (g.pending) {
    g.pending.frame++;
    if (g.pending.frame >= g.pending.window) resolvePending(m, g.pending);
  }
  if (m.phase !== 'ground' || !m.ground) return;

  for (const f of m.fighters) {
    const busy = (g.pending && g.pending.by === f.side) || (g.strike && g.strike.by === f.side);
    if (!busy) {
      regenStamina(f, 0.5);
      armRecover(f);
    }
  }

  g.idleTicks = activity ? 0 : g.idleTicks + 1;
  if (g.idleTicks >= GROUND_IDLE_STANDUP && !g.pending) {
    m.events.push({ type: 'refStandup', x: g.anchorX, text: 'RINGRICHTER: AUFSTEHEN!' });
    standUp(m);
  }
}

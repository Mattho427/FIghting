import type { Intent } from '../core/input';
import { GROUND_COOLDOWN } from './constants';
import { spendStamina, staminaFactor } from './fighter';
import { POSITIONS, groundHooks } from './ground';
import { endMatch } from './outcome';
import type { Dir, GroundPosition, Match, PressQuality, Side, SubmissionId } from './types';

export interface SubmissionDef {
  name: string;
  onEscape: { position: GroundPosition; top: 'attacker' | 'defender' };
}

export const SUBMISSIONS: Record<SubmissionId, SubmissionDef> = {
  armbar: { name: 'Armbar', onEscape: { position: 'closedGuard', top: 'defender' } },
  armbarGuard: { name: 'Armbar', onEscape: { position: 'closedGuard', top: 'defender' } },
  triangle: { name: 'Triangle', onEscape: { position: 'halfGuard', top: 'defender' } },
  kimura: { name: 'Kimura', onEscape: { position: 'halfGuard', top: 'attacker' } },
  kimuraHalf: { name: 'Kimura', onEscape: { position: 'halfGuard', top: 'defender' } },
  rnc: { name: 'Rear Naked Choke', onEscape: { position: 'closedGuard', top: 'defender' } },
};

export const SUB_START = 30;
export const SUB_MAX_TICKS = 420;
const PRESS_VALUE = 4.5;
/** Abstand (Ticks) für volle Wirkung: schneller = Mashing, langsamer = zu zögerlich. */
const RHYTHM_MIN = 8;
const RHYTHM_MAX = 24;

export function rhythmFactor(interval: number): number {
  if (interval < RHYTHM_MIN) return 0.2;
  if (interval <= RHYTHM_MAX) return 1;
  return 0.8;
}

/** Urteil für den Abstand zum vorigen Druck: zu schnell (Hämmern), im Takt oder zu langsam. */
export function pressQuality(interval: number): PressQuality {
  if (interval < RHYTHM_MIN) return 'fast';
  if (interval <= RHYTHM_MAX) return 'good';
  return 'slow';
}

export function startSubmission(m: Match, attacker: Side, id: SubmissionId): void {
  m.phase = 'submission';
  m.submission = { id, attacker, progress: SUB_START, ticks: 0, lastPress: [-999, -999], lastQuality: [null, null] };
  m.events.push({ type: 'subStart', side: attacker, x: m.ground?.anchorX, text: SUBMISSIONS[id].name.toUpperCase() + '!' });
}

groundHooks.startSubmission = startSubmission;

function pressed(i: Intent): boolean {
  return i.pressed.light || i.pressed.heavy || i.pressed.kick || i.pressed.grab;
}

export function stepSubmission(m: Match, intents: [Intent, Intent]): void {
  const s = m.submission!;
  const att = m.fighters[s.attacker];
  const def = m.fighters[1 - s.attacker];
  s.ticks++;
  for (const f of [att, def]) {
    if (!pressed(intents[f.side])) continue;
    const interval = m.tick - s.lastPress[f.side];
    // Urteil nur, wenn der vorige Druck in diesem Griff lag
    s.lastQuality[f.side] = s.lastPress[f.side] >= m.tick - s.ticks ? pressQuality(interval) : null;
    s.lastPress[f.side] = m.tick;
    const skillMult = f === att
      ? 0.5 + (f.style.stats.submissions / 100) * 0.7
      : 0.8 + (f.style.stats.groundDefense / 100) * 0.6;
    const value = PRESS_VALUE * rhythmFactor(interval) * skillMult * staminaFactor(f);
    s.progress += f === att ? value : -value;
    spendStamina(f, 1.2);
  }
  s.progress += ((att.style.stats.submissions - def.style.stats.groundDefense) / 100) * 0.12;

  const name = SUBMISSIONS[s.id].name;
  if (s.progress >= 100) {
    m.events.push({ type: 'tap', side: s.attacker, x: m.ground?.anchorX, text: 'ABGEKLOPFT!' });
    endMatch(m, s.attacker, 'Submission', name);
    return;
  }
  if (s.progress <= 0 || s.ticks >= SUB_MAX_TICKS) {
    const g = m.ground!;
    const esc = SUBMISSIONS[s.id].onEscape;
    const newTop: Side = esc.top === 'attacker' ? s.attacker : def.side;
    if (newTop !== g.top) g.dir = (-g.dir) as Dir;
    g.top = newTop;
    g.position = esc.position;
    g.changedAt = m.tick;
    g.weight = POSITIONS[esc.position].settle;
    g.pending = null;
    g.strike = null;
    g.idleTicks = 0;
    g.cooldown = [GROUND_COOLDOWN, GROUND_COOLDOWN];
    m.submission = null;
    m.phase = 'ground';
    m.events.push({ type: 'subEscape', side: def.side, x: g.anchorX, text: 'BEFREIT!' });
  }
}

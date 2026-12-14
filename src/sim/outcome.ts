import { planeDist } from './depth';
import { ARM_BREAK } from './fatigue';
import type { Intent } from '../core/input';
import { FOLLOW_RANGE, KNOCKDOWNS_FOR_TKO, KNOCKDOWN_DAZE, KNOCKDOWN_TICKS, START_X } from './constants';
import { setAction } from './fighter';
import { enterGround } from './ground';
import { cornerWork } from './corner';
import { scoreRound, verdict } from './judges';
import { addPoints } from './scoring';
import { applyStance, separate } from './standup';
import type { Dir, Match, ResultMethod, Side } from './types';
import { ZONE_RECOVERY, maxStamina } from './zones';

/** Begründung, wenn der Ringarzt wegen eines Cuts abbricht. */
export const DOCTOR_STOP = 'Ringarzt bricht ab (Cut)';

export function endMatch(m: Match, winner: Side | null, method: ResultMethod, detail: string): void {
  if (m.result) return;
  m.result = { winner, method, round: m.round, timeTicks: m.roundTicks, detail };
  m.phase = 'over';
  if (method === 'KO') m.events.push({ type: 'ko', side: winner ?? undefined, text: 'K.O.!' });
  if (method === 'TKO') m.events.push({ type: 'tko', side: winner ?? undefined, text: 'T.K.O.!' });
  if (method === 'Entscheidung' || method === 'Unentschieden') m.events.push({ type: 'decision', side: winner ?? undefined });
}

/** Prüft nach jedem Tick KO, TKO und Niederschlag. */
export function checkFinish(m: Match): void {
  if (m.phase === 'over' || m.phase === 'roundBreak') return;
  for (const f of m.fighters) {
    if (f.health <= 0) {
      endMatch(m, (1 - f.side) as Side, 'KO', 'Niedergeschlagen');
      return;
    }
  }
  for (const f of m.fighters) {
    if (f.cut < 100) continue;
    // Der Ringrichter unterbricht, der Ringarzt sieht sich den Cut an und bricht ab
    m.events.push({ type: 'doctor', side: f.side, x: f.x, text: 'RINGARZT!' });
    endMatch(m, (1 - f.side) as Side, 'TKO', DOCTOR_STOP);
    return;
  }
  for (const f of m.fighters) {
    if (f.daze < KNOCKDOWN_DAZE) continue;
    const other = (1 - f.side) as Side;
    if (m.phase === 'ground' || m.phase === 'submission') {
      endMatch(m, other, 'TKO', 'Ringrichter bricht ab');
      return;
    }
    if (m.phase === 'knockdown') continue;
    f.knockdowns++;
    addPoints(m, other, 8, 'knockdown');
    if (f.knockdowns >= KNOCKDOWNS_FOR_TKO) {
      endMatch(m, other, 'TKO', `${KNOCKDOWNS_FOR_TKO} Niederschläge`);
      return;
    }
    m.phase = 'knockdown';
    m.clinch = null;
    m.knockdown = { downed: f.side, ticks: 0 };
    f.daze = 60;
    setAction(f, { kind: 'down' });
    const o = m.fighters[other];
    if (o.action.kind !== 'idle' && o.action.kind !== 'walk') setAction(o, { kind: 'idle' });
    m.events.push({ type: 'knockdown', side: other, x: f.x, text: 'NIEDERSCHLAG!' });
    return;
  }
}

export function stepKnockdown(m: Match, intents: [Intent, Intent]): void {
  const k = m.knockdown!;
  k.ticks++;
  const downed = m.fighters[k.downed];
  const up = m.fighters[1 - k.downed];
  const i = intents[up.side];
  if (i.pressed.grab && planeDist(up, downed) <= FOLLOW_RANGE) {
    const dir = (downed.x >= up.x ? 1 : -1) as Dir;
    enterGround(m, up.side, 'sideControl', dir);
    m.events.push({ type: 'followDown', side: up.side, x: m.ground!.anchorX, text: 'NACHGESETZT!' });
    return;
  }
  applyStance(up, { held: { ...i.held, down: false, block: false }, pressed: i.pressed }, downed);
  separate(m);
  if (k.ticks >= KNOCKDOWN_TICKS) {
    m.phase = 'distance';
    m.knockdown = null;
    downed.daze = 35;
    setAction(downed, { kind: 'idle' });
    downed.facing = (up.x >= downed.x ? 1 : -1) as Dir;
    m.events.push({ type: 'getUp', side: downed.side, x: downed.x, text: 'WIEDER AUF DEN BEINEN' });
  }
}

export function endRound(m: Match): void {
  scoreRound(m, m.round - 1);
  for (const f of m.fighters) f.liverAt = -1;
  m.clinch = null;
  m.ground = null;
  m.submission = null;
  m.knockdown = null;
  if (m.round >= m.config.rounds) {
    const r = verdict(m);
    endMatch(m, r.winner, r.method, r.detail);
    m.result!.cards = r.cards;
    return;
  }
  const stopped = cornerWork(m);
  if (stopped !== null) {
    endMatch(m, (1 - stopped) as Side, 'TKO', DOCTOR_STOP);
    return;
  }
  m.phase = 'roundBreak';
  m.breakTicks = m.config.breakTicks;
  for (const f of m.fighters) setAction(f, { kind: 'idle' });
  m.events.push({ type: 'roundEnd', text: `ENDE RUNDE ${m.round}` });
}

export function stepRoundBreak(m: Match): void {
  m.breakTicks--;
  if (m.breakTicks > 0) return;
  m.round++;
  m.roundTicks = 0;
  m.phase = 'distance';
  for (const f of m.fighters) {
    f.x = START_X[f.side];
    f.z = 0;
    f.aim = 0;
    f.facing = (f.side === 0 ? 1 : -1) as Dir;
    f.stamina = Math.min(maxStamina(f), f.stamina + 60);
    f.leg = Math.max(0, f.leg - ZONE_RECOVERY);
    f.body = Math.max(0, f.body - ZONE_RECOVERY);
    f.daze = 0;
    f.health = Math.min(100, f.health + 8);
    f.arms *= ARM_BREAK;
    f.winded = 0;
    f.duckTicks = 0;
    f.awayTicks = 0;
    f.defendLockout = 0;
    setAction(f, { kind: 'idle' });
  }
  m.events.push({ type: 'roundStart', text: `RUNDE ${m.round}` });
}

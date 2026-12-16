import type { MatchEvent, StrikeKind } from '../sim/types';

/** Ein einzelnes Geräusch: Art, Stärke (0..1) und Stereo-Position (−1 links … 1 rechts). */
export type CueKind = 'punch' | 'kick' | 'block' | 'whiff' | 'grab' | 'slam' | 'tap' | 'bell' | 'bellEnd' | 'cheer' | 'ooh' | 'whistle' | 'roar' | 'ui' | 'uiOk' | 'uiBack' | 'step' | 'shuffle' | 'alarm';

export interface Cue {
  kind: CueKind;
  power: number;
  pan: number;
}

const ARENA_MID = 640;

function panOf(x: number | undefined): number {
  if (x === undefined) return 0;
  return Math.max(-1, Math.min(1, (x - ARENA_MID) / ARENA_MID)) * 0.7;
}

function strikeCue(s: StrikeKind | undefined): CueKind {
  return s === 'kick' || s === 'knee' ? 'kick' : 'punch';
}

const hitPower = (strength: number | undefined) => Math.max(0.25, Math.min(1, (strength ?? 7) / 12));

/** Welche Geräusche die Ereignisse eines Simulations-Ticks auslösen. */
export function cuesFor(events: MatchEvent[]): Cue[] {
  const out: Cue[] = [];
  const add = (kind: CueKind, power: number, x?: number) => out.push({ kind, power, pan: panOf(x) });
  for (const e of events) {
    switch (e.type) {
      case 'hit':
        add(strikeCue(e.strike), hitPower(e.strength), e.x);
        break;
      case 'counter':
        add(strikeCue(e.strike), Math.min(1, hitPower(e.strength) + 0.2), e.x);
        add('cheer', 0.5);
        break;
      case 'groundHit':
        add('punch', 0.5, e.x);
        break;
      case 'block':
        add('block', 0.6, e.x);
        break;
      case 'whiff':
        add('whiff', 0.5, e.x);
        break;
      case 'sidestep':
        add('shuffle', 0.6, e.x);
        break;
      case 'clinch':
      case 'sprawl':
      case 'subStart':
      case 'pullGuard':
        add('grab', 0.6, e.x);
        break;
      case 'takedown':
      case 'throw':
      case 'sweep':
        add('slam', 0.8, e.x);
        break;
      case 'knockdown':
        add('slam', 1, e.x);
        add('ooh', 0.9);
        break;
      case 'tap':
        add('tap', 0.8, e.x);
        add('cheer', 0.9);
        break;
      case 'slip':
        add('shuffle', 0.8, e.x);
        add('ooh', 0.6);
        break;
      case 'shove':
        add('grab', 0.7, e.x);
        add('roar', 0.4);
        break;
      case 'carAlarm':
        add('alarm', 0.7, e.x);
        break;
      case 'roundStart':
        add('bell', 1);
        break;
      case 'roundEnd':
        add('bellEnd', 1);
        break;
      case 'ko':
      case 'tko':
      case 'decision':
        add('bellEnd', 1);
        add('cheer', 1);
        break;
      default:
        break;
    }
  }
  return out;
}

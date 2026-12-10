import { ARENA_LEFT, ARENA_RIGHT, GROUND_COOLDOWN } from './constants';
import { setAction } from './fighter';
import type { Dir, GroundPosition, Match, Side } from './types';

export const GROUND_MARGIN = 60;

export function clampAnchor(x: number): number {
  return Math.min(ARENA_RIGHT - GROUND_MARGIN, Math.max(ARENA_LEFT + GROUND_MARGIN, x));
}

/** Bringt den Kampf auf den Boden. `top` liegt oben und blickt in Richtung `dir`. */
export function enterGround(m: Match, top: Side, position: GroundPosition, dir: Dir): void {
  const anchorX = clampAnchor((m.fighters[0].x + m.fighters[1].x) / 2);
  m.phase = 'ground';
  m.clinch = null;
  m.knockdown = null;
  m.ground = {
    position,
    top,
    anchorX,
    dir,
    pending: null,
    strike: null,
    cooldown: [GROUND_COOLDOWN, GROUND_COOLDOWN],
    idleTicks: 0,
    changedAt: m.tick,
  };
  for (const f of m.fighters) {
    f.x = anchorX;
    f.awayTicks = 0;
    f.duckTicks = 0;
    setAction(f, { kind: 'ground' });
  }
}

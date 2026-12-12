import type { Pose } from '../skeleton';

const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);

/** Atemtakt in Bogenmaß je Tick: frisch ~3 s je Atemzug, völlig ausgepumpt ~1 s. */
export function breathRate(stamina: number): number {
  const ticks = 60 + 120 * clamp01(stamina / 100);
  return (Math.PI * 2) / ticks;
}

/**
 * Atmung und Müdigkeit auf eine Haltung legen. `phase` ist die vom Animator hochgezählte Atemphase.
 * Mit sinkender Ausdauer wird der Atem tiefer; unter 40 sinkt die Deckung (nicht im Block: `guardDrop` = false).
 */
export function breathe(p: Pose, phase: number, stamina: number, guardDrop = true): Pose {
  const s = Math.sin(phase);
  const deep = 1 - clamp01(stamina / 100);
  const torso = (1.2 + 1.6 * deep) * s;
  const y = -(1.1 + 1.3 * deep) * s;
  const tired = guardDrop ? clamp01((40 - stamina) / 40) : 0;
  return {
    x: p.x,
    y: p.y + y,
    a: {
      ...p.a,
      torso: p.a.torso - torso,
      head: p.a.head - torso * 0.5 + 8 * tired,
      uArmN: p.a.uArmN + 25 * tired,
      uArmF: p.a.uArmF + 25 * tired,
      fArmN: p.a.fArmN + 20 * tired,
      fArmF: p.a.fArmF + 20 * tired,
    },
  };
}

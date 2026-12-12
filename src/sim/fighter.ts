import { LOW_STAMINA } from './constants';
import type { Dir, Fighter, Side, StyleDef } from './types';

export function createFighter(style: StyleDef, side: Side, x: number, alt: boolean): Fighter {
  const colors = alt
    ? { ...style.altColors }
    : { topColor: style.outfit.topColor, bottomColor: style.outfit.bottomColor, accent: style.outfit.accent };
  return {
    side,
    style,
    colors,
    x,
    facing: (side === 0 ? 1 : -1) as Dir,
    health: 100,
    daze: 0,
    stamina: 100,
    knockdowns: 0,
    action: { kind: 'idle' },
    actionTicks: 0,
    blockPressedAt: -9999,
    defendLockout: 0,
    duckTicks: 0,
    awayTicks: 0,
  };
}

/** 1 bei genug Ausdauer, 0.75 wenn erschöpft. */
export function staminaFactor(f: Fighter): number {
  return f.stamina < LOW_STAMINA ? 0.75 : 1;
}

export function spendStamina(f: Fighter, n: number): void {
  const efficiency = 1.2 - f.style.stats.cardio / 250;
  // Mehr Muskelmasse kostet mehr Luft: bis +20 % bei 100.
  const bulk = 1 + (f.style.muscle ?? 0) / 500;
  f.stamina = Math.max(0, f.stamina - n * efficiency * bulk);
}

export function regenStamina(f: Fighter, mult = 1): void {
  f.stamina = Math.min(100, f.stamina + (0.1 + (f.style.stats.cardio / 100) * 0.12) * mult);
}

export function powerMult(f: Fighter): number {
  const bulk = 1 + (f.style.muscle ?? 0) / 1000;
  return (0.6 + (f.style.stats.power / 100) * 0.8) * bulk * staminaFactor(f);
}

/** Frame-Anzahl skaliert mit Tempo und Ausdauer. */
export function frames(f: Fighter, n: number): number {
  const speed = 1.15 - (f.style.stats.speed / 100) * 0.3;
  const tired = f.stamina < LOW_STAMINA ? 1.25 : 1;
  return Math.max(1, Math.round(n * speed * tired));
}

export function setAction(f: Fighter, action: Fighter['action']): void {
  f.action = action;
  f.actionTicks = 0;
}

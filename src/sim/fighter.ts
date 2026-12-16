import { AIR_PER_KG, BASE_KG, SLOW_PER_KG } from './weightclass';
import { LOW_STAMINA } from './constants';
import { WINDED_SLOW } from './fatigue';
import { maxStamina } from './zones';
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
    z: 0,
    aim: 0,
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
    leg: 0,
    body: 0,
    swell: 0,
    stance: 'ortho',
    openUntil: -1,
    liverAt: -1,
    cut: 0,
    arms: 0,
    winded: 0,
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
  // ausgezehrt vom Gewichtmachen: bis +25 % Luft
  const dry = 1 + 0.25 * (f.style.drained ?? 0);
  f.stamina = Math.max(0, f.stamina - n * efficiency * bulk * dry);
}

/** Erholung; Körperschaden bremst sie und begrenzt die erreichbare Ausdauer. */
export function regenStamina(f: Fighter, mult = 1): void {
  const cap = maxStamina(f);
  // nach einem Körpertreffer bleibt die Luft kurz weg
  if (f.stamina >= cap || f.winded > 0) return;
  const k = mult * (1 - f.body / 200) * (1 - 0.2 * (f.style.drained ?? 0)) * (1 - AIR_PER_KG * ((f.style.weightKg ?? BASE_KG) - BASE_KG));
  f.stamina = Math.min(cap, f.stamina + (0.1 + (f.style.stats.cardio / 100) * 0.12) * k);
}

export function powerMult(f: Fighter): number {
  const bulk = 1 + (f.style.muscle ?? 0) / 1000;
  return (0.6 + (f.style.stats.power / 100) * 0.8) * bulk * (1 + (f.style.weightEdge ?? 0)) * (1 - 0.15 * (f.style.armHurt ?? 0)) * staminaFactor(f);
}

/** Frame-Anzahl skaliert mit Tempo und Ausdauer. */
export function frames(f: Fighter, n: number): number {
  const speed = 1.15 - (f.style.stats.speed / 100) * 0.3;
  const tired = f.stamina < LOW_STAMINA ? 1.25 : 1;
  const winded = f.winded > 0 ? WINDED_SLOW : 1;
  const mass = 1 + SLOW_PER_KG * ((f.style.weightKg ?? BASE_KG) - BASE_KG);
  return Math.max(1, Math.round(n * speed * tired * winded * mass));
}

export function setAction(f: Fighter, action: Fighter['action']): void {
  f.action = action;
  f.actionTicks = 0;
}

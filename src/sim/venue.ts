import { ARENA_LEFT, ARENA_RIGHT } from './constants';
import type { Fighter, Match } from './types';

export type VenueId = 'ring' | 'cage' | 'garage' | 'roof' | 'warehouse' | 'ship';

/** Ein Kampfort: Grenzen, Name und Regeln (0 bzw. false = keine). */
export interface Venue {
  id: VenueId;
  name: string;
  /** Kurzer Satz für Auswahl und Plakat. */
  line: string;
  left: number;
  right: number;
  /** In den Seilen herausdrehen (W) möglich. */
  pivot: boolean;
  /** Zusätzliche Takedown-Chance gegen einen Gegner an der Grenze. */
  fenceTakedown: number;
  /** Schadensfaktor für Knie gegen einen Gegner an der Grenze. */
  fenceKnee: number;
  /** Faktor auf Takedown- und Wurfschaden. */
  slam: number;
  /** Ausdauer, die ein Treffer gegen die Grenze kostet (Autos). */
  carStamina: number;
  /** Grundchance, dass ein Tritt wegrutscht. */
  slip: number;
  /** Die Menge schubst vom Rand zurück. */
  shove: boolean;
  /** Schwanken des Bodens (px je Tick, Scheitelwert). */
  roll: number;
}

const BASE = { left: ARENA_LEFT, right: ARENA_RIGHT, pivot: true, fenceTakedown: 0, fenceKnee: 1, slam: 1, carStamina: 0, slip: 0, shove: false, roll: 0 };

export const VENUES: Record<VenueId, Venue> = {
  ring: { ...BASE, id: 'ring', name: 'Ring', line: 'Der Keller: Seile, Matte, Lampen.' },
  cage: { ...BASE, id: 'cage', name: 'Käfig', line: 'Gitter statt Seilen: kein Herausdrehen, am Gitter wird gerungen.', pivot: false, fenceTakedown: 0.12, fenceKnee: 1.2 },
  garage: { ...BASE, id: 'garage', name: 'Parkhaus', line: 'Beton und Autos: Würfe tun weh, die Alarmanlagen heulen.', slam: 1.6, carStamina: 6 },
  roof: { ...BASE, id: 'roof', name: 'Dach im Regen', line: 'Nasser Boden: Tritte können wegrutschen.', slip: 0.12 },
  warehouse: { ...BASE, id: 'warehouse', name: 'Lagerhalle', line: 'Die Menge steht im Kreis und schubst zurück.', left: 220, right: 1060, shove: true },
  ship: { ...BASE, id: 'ship', name: 'Schiffsbauch', line: 'Eng, niedrig, der Boden schwankt.', left: 320, right: 960, roll: 0.45 },
};

export const VENUE_ORDER: VenueId[] = ['ring', 'warehouse', 'garage', 'roof', 'ship', 'cage'];

/** Abstand zur Grenze, ab dem man „am Rand“ steht. */
export const EDGE = 14;
/** Ab diesem Abstand zur Grenze steht man am Gitter (Käfigregeln). */
export const FENCE_GAP = 30;
/** So weit schubst die Menge zurück. */
export const SHOVE_PX = 30;
export const SHOVE_COOLDOWN = 120;
export const ALARM_COOLDOWN = 90;
/** Periode des Schwankens (Ticks). */
export const ROLL_PERIOD = 420;

export function venueOf(m: Match): Venue {
  return VENUES[m.config.venue ?? 'ring'] ?? VENUES.ring;
}

export function arenaLeft(m: Match): number {
  return venueOf(m).left;
}

export function arenaRight(m: Match): number {
  return venueOf(m).right;
}

/** Steht `f` an einer Grenze (egal, wo der Gegner ist)? */
export function atEdge(m: Match, f: Fighter, gap = EDGE): boolean {
  return f.x - arenaLeft(m) <= gap || arenaRight(m) - f.x <= gap;
}

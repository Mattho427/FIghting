import type { FigureState } from './motion/figureState';

/** Form des Gesichts aus dem Zustand: Lid (0 offen..1 zu), Brauen (px nach oben), Mund (0 zu..1 offen). */
export interface FaceShape {
  lid: number;
  /** Auge ganz zu: nur noch die Lidlinie. */
  closed: boolean;
  /** Inneres Brauenende (an der Nase), px nach oben. */
  browIn: number;
  /** Äußeres Brauenende, px nach oben. */
  browOut: number;
  mouth: number;
  /** Zusammengebissene Zähne (Mundschutz sichtbar). */
  teeth: boolean;
}

const CLOSED = 0.85;

export function faceShape(s: FigureState): FaceShape {
  const lid = s.ko ? 1 : Math.min(1, Math.max(0.35 * s.effort, 0.6 * s.daze, 0.9 * s.pain));
  let mouth = Math.max(0.8 * s.pain, 0.7 * s.tired, 0.5 * s.daze);
  if (s.ko) mouth = Math.max(mouth, 0.6);
  return {
    lid,
    closed: lid >= CLOSED,
    // Anstrengung: tief und schräg zur Nase; Schmerz: innen hoch, außen tiefer; benommen: entspannt hoch
    browIn: -2.5 * s.effort + 2.5 * s.pain + 1.5 * s.daze,
    browOut: -0.5 * s.effort - 1 * s.pain + 1.5 * s.daze,
    mouth: Math.min(1, mouth),
    teeth: s.effort >= 0.5 && mouth < 0.15,
  };
}

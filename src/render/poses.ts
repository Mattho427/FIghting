import { P, grounded, withAngles, type Pose } from './skeleton';

/*
 * Posen-Bibliothek. Alle Posen blicken nach rechts.
 * P(x, y, torso, head, uArmN, fArmN, uArmF, fArmF, thighN, shinN, thighF, shinF)
 * N = Körperseite zur Kamera, F = abgewandte Seite.
 */

const G = grounded;

// ---------- Stances ----------
const boxing = G(P(4, -96, -78, -72, 45, -80, 70, -95, 70, 95, 118, 100));
const kickboxing = G(P(2, -96, -82, -76, 50, -82, 72, -98, 68, 96, 120, 98));
const muaythai = G(P(0, -98, -88, -80, 30, -100, 45, -105, 76, 92, 110, 95));
const karate = G(P(0, -96, -88, -85, 15, 5, 100, -15, 58, 96, 128, 102));
const wrestling = G(P(6, -70, -42, -18, 35, 5, 45, 15, 35, 115, 140, 80));
const judo = G(P(2, -96, -82, -78, 25, -10, 40, -5, 75, 95, 112, 96));
const bjj = G(P(4, -90, -72, -62, 40, -35, 55, -45, 64, 102, 124, 95));

// Ginga: tief, breit, ein Arm schützt das Gesicht, der andere schwingt hinten
const capoeira = G(P(0, -84, -72, -64, 22, -62, 145, 115, 56, 108, 134, 96));
// aufrecht, seitlich, Hände tief: alles für die Beine
const taekwondo = G(P(2, -100, -88, -82, 56, -58, 80, -84, 74, 92, 116, 98));
// leicht gebeugt, Hände suchen Griff an der Jacke
const sambo = G(P(4, -86, -66, -50, 30, -15, 42, 0, 60, 108, 128, 90));
// aufrecht, beide Hände vorn auf der Mittellinie
const kungfu = G(P(2, -94, -90, -84, 20, -15, 30, -25, 72, 96, 112, 98));

export const STANCES: Record<string, Pose> = {
  boxing, kickboxing, muaythai, karate, wrestling, judo, bjj, capoeira, taekwondo, sambo, kungfu,
};

// ---------- Schlagposen (abgeleitet von einer Stance) ----------
export type StrikeShape = { chamber?: (s: Pose) => Pose; hit: (s: Pose) => Pose };

export const STRIKES: Record<string, StrikeShape> = {
  jab: { hit: (s) => withAngles(s, { uArmN: -6, fArmN: -4, torso: s.a.torso + 6, head: s.a.head + 4 }, 6) },
  cross: { hit: (s) => withAngles(s, { uArmF: -6, fArmF: -4, torso: s.a.torso + 12, head: s.a.head + 8, thighF: s.a.thighF + 8 }, 8) },
  hook: { hit: (s) => withAngles(s, { uArmN: -12, fArmN: 38, torso: s.a.torso + 10 }, 4) },
  bodyHook: { hit: (s) => withAngles(s, { uArmN: 28, fArmN: 12, torso: s.a.torso + 20, head: s.a.head + 18, thighN: 55, shinN: 105, thighF: 128, shinF: 95 }, 4, 8) },
  uppercut: { hit: (s) => withAngles(s, { uArmF: 40, fArmF: -82, torso: s.a.torso + 6 }, 4, 3) },
  overhand: {
    chamber: (s) => withAngles(s, { uArmF: -100, fArmF: -60, torso: s.a.torso - 8 }),
    hit: (s) => withAngles(s, { uArmF: -25, fArmF: 25, torso: s.a.torso + 20, head: s.a.head + 15 }, 10, 4),
  },
  roundhouse: {
    chamber: (s) => withAngles(s, { thighF: -10, shinF: 110, torso: s.a.torso - 15, uArmF: 100, fArmF: 60 }),
    hit: (s) => withAngles(s, { thighF: -22, shinF: -24, torso: -128, head: -105, uArmF: 120, fArmF: 90, thighN: 86, shinN: 92 }, 0, -4),
  },
  lowKick: {
    chamber: (s) => withAngles(s, { thighF: 30, shinF: 120, torso: s.a.torso - 6 }),
    hit: (s) => withAngles(s, { thighF: 35, shinF: 42, torso: -100, head: -88, uArmF: 100, fArmF: 70, thighN: 86, shinN: 92 }),
  },
  teep: {
    chamber: (s) => withAngles(s, { thighN: -35, shinN: 95, torso: -96 }),
    hit: (s) => withAngles(s, { thighN: -6, shinN: -2, torso: -112, head: -92, thighF: 98, shinF: 90 }, -4, -2),
  },
  frontKick: {
    chamber: (s) => withAngles(s, { thighN: -40, shinN: 95, torso: -95 }),
    hit: (s) => withAngles(s, { thighN: -18, shinN: -16, torso: -108, head: -92, thighF: 98, shinF: 90 }, -2, -3),
  },
  knee: {
    chamber: (s) => withAngles(s, { thighF: 30, shinF: 110 }),
    hit: (s) => withAngles(s, { thighF: -40, shinF: 70, torso: -98, head: -85, thighN: 88, shinN: 92 }, 0, -2),
  },
  elbow: { hit: (s) => withAngles(s, { uArmF: -8, fArmF: 172, torso: s.a.torso + 14, head: s.a.head + 10 }, 8) },
  clinchPunch: { hit: (s) => withAngles(s, { uArmN: 25, fArmN: -25 }) },
  clinchUppercut: { hit: (s) => withAngles(s, { uArmF: 60, fArmF: -80, torso: s.a.torso + 5 }, 0, 3) },
  lungePunch: { hit: (s) => withAngles(s, { uArmN: -4, fArmN: -3, torso: -84, thighN: 48, shinN: 98, thighF: 140, shinF: 100 }, 14, 6) },
  gyakuZuki: { hit: (s) => withAngles(s, { uArmF: -5, fArmF: -4, uArmN: 100, fArmN: -20, torso: -80, thighF: 135 }, 8, 2) },
  // Drehtritt: eingedreht ausholen, dann das hintere Bein waagrecht durch
  spinKick: {
    chamber: (s) => withAngles(s, { thighF: 10, shinF: 125, torso: s.a.torso - 20, head: s.a.head - 10, uArmF: 110, fArmF: 80 }),
    hit: (s) => withAngles(s, { thighF: -14, shinF: -16, torso: -135, head: -112, uArmF: 130, fArmF: 100, thighN: 88, shinN: 92 }, 2, -4),
  },
  // Axt-Tritt: Bein gestreckt hoch, Ferse fällt von oben
  axeKick: {
    chamber: (s) => withAngles(s, { thighF: -75, shinF: -70, torso: -100, head: -90 }),
    hit: (s) => withAngles(s, { thighF: -28, shinF: 20, torso: -104, head: -88, thighN: 88, shinN: 92 }, 2, -2),
  },
  footSweep: {
    chamber: (s) => withAngles(s, { thighN: 60, shinN: 110 }),
    hit: (s) => withAngles(s, { thighN: 50, shinN: 70, torso: -95 }),
  },
};

// ---------- Weitere Einzelposen ----------
export const POSES: Record<string, Pose> = {
  ...STANCES,
  block: G(P(2, -94, -72, -60, 72, -92, 78, -98, 70, 95, 118, 100)),
  duck: G(P(6, -78, -48, -28, 60, -58, 72, -75, 42, 118, 135, 82)),
  hit: G(P(-4, -96, -100, -124, 82, 40, 100, 60, 75, 95, 115, 98)),
  hitHeavy: G(P(-10, -94, -112, -140, 100, 60, 120, 90, 68, 100, 120, 95)),
  stumble: G(P(10, -80, -25, -10, 60, 50, 70, 60, 58, 112, 140, 70)),
  shoot: P(18, -58, -14, -8, 8, 14, 18, 20, 76, 172, 160, 172),
  clinchReach: G(P(8, -94, -68, -60, -28, -32, -20, -24, 66, 98, 120, 98)),
  clinch: G(P(0, -94, -80, -70, -40, 60, -30, 70, 72, 96, 116, 98)),
  bodyLock: G(P(10, -82, -52, -35, 22, 62, 30, 72, 58, 105, 128, 92)),
  trip: G(P(12, -86, -60, -45, 25, 60, 30, 70, 45, 45, 120, 95)),
  hipThrow: G(P(16, -78, -40, -25, -15, 140, 10, 150, 70, 100, 115, 85)),
  down: P(0, -14, 180, 186, 150, 125, 165, 140, -35, 55, -20, 68),
  sitUp: P(0, -14, -125, -100, 120, 95, 130, 100, -15, 70, -5, 78),
  victory: G(P(0, -98, -90, -85, -120, -95, -60, -80, 80, 95, 100, 92)),
};

// ---------- Paare für Clinch, Boden und Submissions ----------
// Rahmen: der obere Kämpfer blickt nach rechts, Anker bei x = 0.
export interface PosePair {
  top: Pose;
  bottom: Pose;
  /** Oberen Kämpfer zuerst zeichnen (liegt dann hinten). */
  topFirst?: boolean;
  /** Kameranahe Glieder des zuerst gezeichneten Kämpfers kommen ganz nach vorn. */
  split?: boolean;
}

// Unterer Kämpfer auf dem Rücken, Kopf rechts
const BOTTOM_BACK = P(0, -16, 0, 2, -70, -110, -50, -100, -160, 140, -170, 145);

export const PAIRS: Record<string, PosePair> = {
  clinch: { top: POSES.clinch, bottom: POSES.clinch },
  closedGuard: {
    split: true,
    top: P(-30, -58, -70, -55, 62, 75, 70, 85, 72, 180, 82, 182),
    bottom: P(0, -16, 0, 4, -100, -170, -80, -150, -108, 175, -116, 168),
  },
  halfGuard: {
    split: true,
    top: P(-12, -46, -28, -18, 70, 20, 85, 40, 82, 178, 110, 182),
    bottom: P(0, -16, 0, 6, -80, -150, -60, -120, -130, 150, 186, 182),
  },
  sideControl: {
    top: P(-6, -46, -8, 4, 82, 12, 68, 30, 96, 178, 126, 176),
    bottom: P(0, -16, 0, 4, -88, -140, -70, -120, -150, 132, -166, 140),
  },
  mount: {
    top: P(22, -52, -86, -78, 72, 78, 80, 88, 66, 180, 76, 182),
    bottom: P(0, -16, 0, 2, -62, -100, -48, -92, -160, 140, -168, 145),
  },
  backControl: {
    top: P(-18, -20, -116, -80, -8, -150, 4, -140, -22, 62, -12, 52),
    bottom: P(16, -22, -104, -84, -60, -140, -48, -130, -10, 45, -4, 40),
    topFirst: true,
    split: true,
  },
  armbar: {
    top: P(58, -20, 0, 6, -135, -112, -128, -100, 186, 178, -52, 80),
    bottom: P(0, -16, 0, 2, -94, -94, -40, -90, -150, 135, -165, 140),
  },
  armbarGuard: {
    split: true,
    top: P(-24, -60, -55, -40, 62, 80, 70, 85, 75, 180, 85, 182),
    bottom: P(0, -16, 0, 4, -110, -150, -70, -140, -96, -150, -112, -175),
  },
  triangle: {
    split: true,
    top: P(-24, -56, -42, -10, 62, 85, 72, 90, 75, 180, 85, 182),
    bottom: P(0, -16, 0, 4, -120, -165, -90, -160, -104, -165, -118, 178),
  },
  kimura: {
    top: P(-4, -50, -40, -30, 80, 70, 95, 80, 96, 178, 126, 176),
    bottom: P(0, -16, 0, 4, -60, 190, -70, -120, -150, 132, -166, 140),
  },
  kimuraHalf: {
    split: true,
    top: P(-12, -44, -20, -8, 70, 20, 85, 40, 82, 178, 110, 182),
    bottom: P(0, -18, -30, -20, -40, 40, -60, -20, -130, 150, 186, 182),
  },
  rnc: {
    top: P(-18, -20, -118, -78, -14, -165, 0, -150, -22, 62, -12, 52),
    bottom: { ...BOTTOM_BACK, x: 16, y: -22, a: { ...BOTTOM_BACK.a, torso: -104, head: -70, uArmN: -50, fArmN: -150, uArmF: -40, fArmF: -140, thighN: -10, shinN: 45, thighF: -4, shinF: 40 } },
    topFirst: true,
    split: true,
  },
};

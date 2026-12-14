/** Hintergrundmusik als Schrittmuster (16 Schritte je Takt); erzeugt wird der Klang in engine.ts. */
export type Scene = 'title' | 'street' | 'home' | 'gym' | 'fight' | 'night';
export const SCENES: Scene[] = ['title', 'street', 'home', 'gym', 'fight', 'night'];

export type Inst = 'kick' | 'snare' | 'hat' | 'tom' | 'bass' | 'pad' | 'lead';

export interface Note {
  step: number;
  inst: Inst;
  /** MIDI-Tonhöhe (nur Bass, Fläche, Melodie). */
  pitch?: number;
  /** Länge in Schritten. */
  len?: number;
  vel: number;
}

export interface Pattern {
  bpm: number;
  steps: number;
  notes: Note[];
}

/** Welche Musik zu welchem Bildschirm gehört. */
export function sceneFor(screen: string, mode?: string): Scene {
  switch (screen) {
    case 'title':
    case 'slots':
    case 'create':
      return 'title';
    case 'morning':
    case 'home':
    case 'locker':
      return 'home';
    case 'gym':
    case 'drill':
    case 'lesson':
    case 'fitness':
    case 'sparringResult':
      return 'gym';
    case 'fightnight':
      return 'night';
    case 'select':
    case 'result':
      return 'fight';
    case 'fight':
      return mode === 'sparring' ? 'gym' : mode === 'career' ? 'night' : 'fight';
    default:
      return 'street';
  }
}

/** Akkorde in a-Moll (dunkel, Hinterhof): a – F – d – E. */
const CHORDS = [
  [57, 60, 64],
  [53, 57, 60],
  [50, 53, 57],
  [52, 56, 59],
];
const ROOTS = [33, 29, 38, 28];

function every(inst: Inst, steps: number[], bars: number, vel: number, pitch?: number): Note[] {
  const out: Note[] = [];
  for (let b = 0; b < bars; b++) for (const s of steps) out.push({ step: b * 16 + s, inst, vel, pitch });
  return out;
}

function chords(bars: number, vel: number, len = 16): Note[] {
  const out: Note[] = [];
  for (let b = 0; b < bars; b++) for (const p of CHORDS[b % 4]) out.push({ step: b * 16, inst: 'pad', pitch: p, len, vel });
  return out;
}

function bass(bars: number, steps: number[], vel: number, len = 3): Note[] {
  const out: Note[] = [];
  for (let b = 0; b < bars; b++) for (const s of steps) out.push({ step: b * 16 + s, inst: 'bass', pitch: ROOTS[b % 4], len, vel });
  return out;
}

const EIGHTHS = [0, 2, 4, 6, 8, 10, 12, 14];

export const PATTERNS: Record<Scene, Pattern> = {
  // Titel: langsam, Fläche, ein dumpfer Schlag pro Takt
  title: { bpm: 72, steps: 64, notes: [...chords(4, 0.5), ...bass(4, [0, 8], 0.5, 6), ...every('kick', [0], 4, 0.5)] },
  // Stadt bei Nacht: ruhiger, schleppender Beat
  street: {
    bpm: 86,
    steps: 64,
    notes: [
      ...every('kick', [0, 7, 10], 4, 0.7),
      ...every('snare', [4, 12], 4, 0.5),
      ...every('hat', EIGHTHS, 4, 0.22),
      ...bass(4, [0, 7, 10], 0.6),
      ...chords(4, 0.28),
    ],
  },
  // Zuhause: nur Fläche und eine leise Spieluhr-Melodie
  home: {
    bpm: 64,
    steps: 64,
    notes: [
      ...chords(4, 0.35),
      ...[69, 72, 76, 74, 72, 69, 65, 64].map((p, i) => ({ step: i * 8, inst: 'lead' as Inst, pitch: p, len: 4, vel: 0.18 })),
    ],
  },
  // Gym: Boom-Bap zum Trainieren
  gym: {
    bpm: 94,
    steps: 32,
    notes: [
      ...every('kick', [0, 3, 8, 11], 2, 0.8),
      ...every('snare', [4, 12], 2, 0.6),
      ...every('hat', [0, 2, 4, 6, 8, 10, 12, 14, 15], 2, 0.25),
      ...bass(2, [0, 3, 8, 11], 0.6, 2),
    ],
  },
  // Schnellkampf und freier Kampf: treibend
  fight: {
    bpm: 128,
    steps: 32,
    notes: [
      ...every('kick', [0, 4, 8, 12], 2, 0.8),
      ...every('snare', [4, 12], 2, 0.55),
      ...every('hat', [2, 6, 10, 14], 2, 0.3),
      ...bass(2, EIGHTHS, 0.55, 1),
      ...[0, 3, 6, 16, 19, 22].map((s) => ({ step: s, inst: 'lead' as Inst, pitch: s < 16 ? 69 : 67, len: 2, vel: 0.16 })),
    ],
  },
  // Kampfabend: große Trommeln, Spannung
  night: {
    bpm: 110,
    steps: 32,
    notes: [
      ...every('tom', [0, 3, 6, 8, 10, 12, 14], 2, 0.7),
      ...every('kick', [0, 8], 2, 0.9),
      ...every('hat', [4, 12], 2, 0.2),
      ...bass(2, [0], 0.6, 14),
      ...[57, 60, 63].map((p) => ({ step: 0, inst: 'pad' as Inst, pitch: p, len: 32, vel: 0.22 })),
    ],
  },
};

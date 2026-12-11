/** Lautstärke-Stufen, die Taste M der Reihe nach durchschaltet. */
export const VOLUME_LEVELS = ['laut', 'leise', 'aus'] as const;
export type Volume = (typeof VOLUME_LEVELS)[number];

export const VOLUME_GAIN: Record<Volume, number> = { laut: 1, leise: 0.35, aus: 0 };

const KEY = 'underground-fight.audio';

export interface KeyValue {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

export function nextVolume(v: Volume): Volume {
  return VOLUME_LEVELS[(VOLUME_LEVELS.indexOf(v) + 1) % VOLUME_LEVELS.length];
}

export function volumeLabel(v: Volume): string {
  return `TON: ${v.toUpperCase()}`;
}

export function loadVolume(st: KeyValue | null): Volume {
  try {
    const v = st?.getItem(KEY);
    return (VOLUME_LEVELS as readonly string[]).includes(v ?? '') ? (v as Volume) : 'laut';
  } catch {
    return 'laut';
  }
}

export function saveVolume(st: KeyValue | null, v: Volume): void {
  try {
    st?.setItem(KEY, v);
  } catch {
    // Kein Speicher (z. B. gesperrt): dann gilt die Einstellung nur bis zum Neuladen.
  }
}

/** Kleiner Schlüssel-Wert-Speicher (im Browser localStorage), für Einstellungen neben dem Spielstand. */
export interface KeyValue {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

export function readKey(st: KeyValue | null, k: string): string | null {
  try {
    return st?.getItem(k) ?? null;
  } catch {
    return null;
  }
}

export function writeKey(st: KeyValue | null, k: string, v: string): void {
  try {
    st?.setItem(k, v);
  } catch {
    // Kein Speicher: gilt dann nur bis zum Neuladen.
  }
}

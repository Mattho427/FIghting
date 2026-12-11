import type { Cue, CueKind } from './cues';
import type { Scene } from './music';

/** Wohin Töne gehen. Ohne Einbau (Tests, kein Browser-Ton) ist alles still. */
export interface SoundSink {
  cues(c: Cue[]): void;
  /** Hintergrund: Musik der Szene, crowd = wie voll die Halle ist (0..1). */
  scene(s: Scene, crowd?: number): void;
}

const SILENT: SoundSink = { cues() {}, scene() {} };
let current: SoundSink = SILENT;

export function sound(): SoundSink {
  return current;
}

export function setSound(s: SoundSink | null): void {
  current = s ?? SILENT;
}

/** Für Tests: merkt sich, was gespielt wurde. */
export class RecordingSink implements SoundSink {
  played: CueKind[] = [];
  lastScene: Scene | null = null;
  crowd = 0;
  cues(c: Cue[]): void {
    this.played.push(...c.map((x) => x.kind));
  }
  scene(s: Scene, crowd = 0): void {
    this.lastScene = s;
    this.crowd = crowd;
  }
}

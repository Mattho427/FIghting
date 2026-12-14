import type { RenderFigure } from '../render/animator';
import type { View } from '../render/camera';
import type { FigureLook } from '../render/figure';
import { solvePose } from '../render/skeleton';
import { atDepth } from '../render/depth';
import type { Side } from '../sim/types';

/** Animationsschritte vor und nach dem K.o., die die Wiederholung zeigt. */
export const REPLAY_BEFORE = 60;
export const REPLAY_AFTER = 30;
/** Bildschirm-Ticks der Wiederholung: halb so schnell. */
export const REPLAY_TICKS = 2 * (REPLAY_BEFORE + REPLAY_AFTER);
/** So viele Schritte hält der Ringpuffer. */
const KEEP = 150;

/** Ein Treffer-Funke, wie er im Kampf erschien. */
export interface Impact {
  x: number;
  y: number;
  strength: number;
  counter: boolean;
  /** Richtung des Schweißnebels (±1), falls einer wegspritzte. */
  mist?: 1 | -1;
}

/** Ein aufgezeichneter Animationsschritt (tief kopiert). */
export interface ReplayFrame {
  figs: RenderFigure[];
  looks: [FigureLook, FigureLook];
  impacts: Impact[];
}

/** Zeichnet die gezeigten Figuren je Schritt auf, damit der K.o. wiederholt werden kann. */
export class Recorder {
  private frames: { i: number; f: ReplayFrame }[] = [];
  private total = 0;
  private koAt: number | null = null;
  private impacts: Impact[] = [];

  /** Ein Animationsschritt; nach dem K.o. nur noch so viele, wie die Wiederholung zeigt. */
  record(figs: RenderFigure[], looks: [FigureLook, FigureLook]): void {
    if (this.koAt !== null && this.total >= this.koAt + REPLAY_AFTER) return;
    this.frames.push({
      i: this.total,
      f: { figs: structuredClone(figs), looks: [{ ...looks[0] }, { ...looks[1] }], impacts: this.impacts },
    });
    this.impacts = [];
    this.total++;
    if (this.frames.length > KEEP) this.frames.shift();
  }

  /** Ein Treffer-Funke; gehört zum nächsten aufgezeichneten Schritt. */
  impact(x: number, y: number, strength: number, counter: boolean, mist?: 1 | -1): void {
    this.impacts.push(mist ? { x, y, strength, counter, mist } : { x, y, strength, counter });
  }

  /** Der nächste Schritt ist der K.o. (nur der erste zählt). */
  mark(): void {
    if (this.koAt === null) this.koAt = this.total;
  }

  get marked(): boolean {
    return this.koAt !== null;
  }

  /** Die Schritte rund um den K.o. */
  clip(before: number, after: number): ReplayFrame[] {
    const ko = this.koAt;
    if (ko === null) return [];
    return this.frames.filter((fr) => fr.i >= ko - before && fr.i < ko + after).map((fr) => fr.f);
  }
}

/** Kamera der Wiederholung: nah am Kopf des Getroffenen, tiefer, gekippt; fährt langsam heran (k 0..1). */
export function replayView(frame: ReplayFrame, k: number, loser: Side): View & { tilt: number } {
  const f = frame.figs.find((q) => q.side === loser) ?? frame.figs[0];
  const head = atDepth(f.ax, f.z ?? 0, solvePose(f.pose, f.ax, f.ay, f.mirror).head);
  return { cx: head.x, cy: head.y + 40, zoom: 1.7 + 0.25 * Math.max(0, Math.min(1, k)), tilt: 3 };
}

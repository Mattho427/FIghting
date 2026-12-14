import type { RenderFigure } from '../animator';
import { lerpAngle, SEGMENTS, type Pose } from '../skeleton';

/** Weiter als das springt ein Kämpfer nur bei einem Neustart (neue Runde, Revanche): dann nicht mischen. */
const MAX_JUMP = 120;

function mixPose(a: Pose, b: Pose, t: number): Pose {
  const out = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, a: { ...b.a } };
  for (const k of SEGMENTS) out.a[k] = lerpAngle(a.a[k], b.a[k], t);
  return out;
}

/** Zwischenbild zwischen zwei Figurenständen; `alpha` 0 = vorher, 1 = jetzt. */
export function blendFigures(prev: RenderFigure[], cur: RenderFigure[], alpha: number): RenderFigure[] {
  if (alpha >= 1) return cur;
  return cur.map((c) => {
    const p = prev.find((q) => q.side === c.side && q.part === c.part);
    if (!p || p.mirror !== c.mirror || Math.abs(p.ax - c.ax) > MAX_JUMP) return c;
    return {
      ...c,
      ax: p.ax + (c.ax - p.ax) * alpha,
      ay: p.ay + (c.ay - p.ay) * alpha,
      z: (p.z ?? 0) + ((c.z ?? 0) - (p.z ?? 0)) * alpha,
      // Betrag mischen: beim Umdrehen springt das Vorzeichen mit der Blickrichtung
      turn: Math.sign(c.turn || 1) * (Math.abs(p.turn) + (Math.abs(c.turn) - Math.abs(p.turn)) * alpha),
      pose: mixPose(p.pose, c.pose, alpha),
    };
  });
}

/** Merkt sich die letzten beiden Figurenstände. Ohne neuen Spielschritt friert das Bild ein. */
export class FigureHistory {
  private prev: RenderFigure[] = [];
  private cur: RenderFigure[] = [];
  private tick = Number.NaN;

  push(figs: RenderFigure[], tick: number): void {
    this.prev = tick === this.tick ? figs : this.cur.length ? this.cur : figs;
    this.cur = figs;
    this.tick = tick;
  }

  at(alpha: number): RenderFigure[] {
    return blendFigures(this.prev, this.cur, alpha);
  }

  get latest(): RenderFigure[] {
    return this.cur;
  }
}

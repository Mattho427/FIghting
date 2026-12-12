import { BONES, type Vec } from '../skeleton';

const DEG = 180 / Math.PI;

/**
 * Zwei-Knochen-IK fürs Bein: Winkel (Posen-System, Blick nach rechts) für Oberschenkel und Unterschenkel,
 * damit der Fuß von der Hüfte aus `foot` erreicht. Das Knie zeigt in Blickrichtung.
 */
export function legIK(hip: Vec, foot: Vec, mirror: 1 | -1): { thigh: number; shin: number } {
  const dx = (foot.x - hip.x) * mirror;
  const dy = foot.y - hip.y;
  const l1 = BONES.thigh;
  const l2 = BONES.shin;
  const line = Math.atan2(dy, dx);
  const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 1e-6);
  if (d < 1e-6) return { thigh: 90, shin: 90 };
  const cosA = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  const thigh = line - Math.acos(cosA);
  const kx = Math.cos(thigh) * l1;
  const ky = Math.sin(thigh) * l1;
  const ex = Math.cos(line) * d;
  const ey = Math.sin(line) * d;
  const shin = Math.atan2(ey - ky, ex - kx);
  return { thigh: thigh * DEG, shin: shin * DEG };
}

/** Ab so viel Abstand (px) zur Ruheposition macht ein Fuß einen Schritt. */
const STEP_AT = 10;
/** Dauer eines Schritts (Ticks) und Höhe des Bogens (px). */
const STEP_TICKS = 5;
const STEP_LIFT = 6;
/** Schrittziel liegt um so viele Ticks Bewegung voraus. */
const LEAD = 5;
/** Ab so viel Bewegung (px) in einem Tick ist es kein Gehen mehr, sondern ein Satz: die Füße gehen mit. */
const HOP = 12;

interface Foot {
  x: number;
  step: { from: number; to: number; t: number } | null;
}

/**
 * Feste Füße: Jeder Fuß bleibt auf seinem Bodenpunkt (Weltkoordinaten), bis das Becken zu weit weg ist;
 * dann setzt er in einem kurzen Bogen nach. Nie beide Füße gleichzeitig in der Luft.
 * Rückgabe: Fußpunkte, y = Höhe über dem Boden (0 = steht, negativ = in der Luft).
 */
export class Footwork {
  private feet: { n: Foot; f: Foot } | null = null;
  private lastX = Number.NaN;
  private mirror: 1 | -1 = 1;

  update(pelvisX: number, mirror: 1 | -1, rest: { n: number; f: number }, on: boolean): { n: Vec; f: Vec } {
    const target = (k: 'n' | 'f') => pelvisX + rest[k] * mirror;
    const raw = Number.isFinite(this.lastX) ? pelvisX - this.lastX : 0;
    this.lastX = pelvisX;
    if (!on || !this.feet || mirror !== this.mirror) {
      this.mirror = mirror;
      this.feet = { n: { x: target('n'), step: null }, f: { x: target('f'), step: null } };
      return { n: { x: this.feet.n.x, y: 0 }, f: { x: this.feet.f.x, y: 0 } };
    }
    const feet = this.feet;
    // Großer Sprung in einem Tick (Wegstoßen, Lösen aus dem Clinch): der ganze Körper samt Füßen bewegt sich mit
    if (Math.abs(raw) > HOP) {
      for (const k of ['n', 'f'] as const) {
        feet[k].x += raw;
        const st = feet[k].step;
        if (st) st.from += raw;
      }
    }
    const v = Math.abs(raw) > HOP ? 0 : raw;
    // laufende Schritte weiter
    for (const k of ['n', 'f'] as const) {
      const s = feet[k].step;
      if (!s) continue;
      s.t++;
      s.to = target(k) + v * LEAD * (1 - s.t / STEP_TICKS);
      if (s.t >= STEP_TICKS) {
        feet[k].x = s.to;
        feet[k].step = null;
      } else {
        feet[k].x = s.from + (s.to - s.from) * (s.t / STEP_TICKS);
      }
    }
    // neuer Schritt: wer zu weit weg ist; beim Vorgehen zuerst der vordere, beim Zurückgehen der hintere Fuß
    if (!feet.n.step && !feet.f.step) {
      const front: 'n' | 'f' = rest.n >= rest.f ? 'n' : 'f';
      const back: 'n' | 'f' = front === 'n' ? 'f' : 'n';
      const forward = v * mirror >= 0;
      const order: ('n' | 'f')[] = forward ? [front, back] : [back, front];
      for (const k of order) {
        if (Math.abs(feet[k].x - target(k)) > STEP_AT) {
          feet[k].step = { from: feet[k].x, to: target(k) + v * LEAD, t: 0 };
          break;
        }
      }
    }
    const out = (k: 'n' | 'f'): Vec => {
      const s = feet[k].step;
      return { x: feet[k].x, y: s ? -STEP_LIFT * Math.sin((s.t / STEP_TICKS) * Math.PI) || -0.01 : 0 };
    };
    return { n: out('n'), f: out('f') };
  }
}

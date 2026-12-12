import { ROSTER } from '../career/roster';
import { hashSeed, type CareerState } from '../career/state';
import { random } from '../core/rng';
import { CAT_SPOTS, PATHS, SPOTS, type Point, type SpotId } from './map';

/** Ein Gegner, der heute an einem Treffpunkt herumsteht. */
export interface Hangout {
  id: string;
  spot: SpotId;
  x: number;
  y: number;
}

/** So nah muss man kommen, damit ein Gegner etwas sagt. */
export const BUBBLE_RANGE = 170;
/** Tempo der Passanten in Pixeln pro Tick. */
const PED_SPEED = 1.4;

const SPOT_IDS = Object.keys(SPOTS) as SpotId[];

/** Wer heute wo steht: ein bis zwei Gegner, nur abhängig von Seed und Tag (der Rivale dreifach gewichtet). */
export function hangouts(c: CareerState): Hangout[] {
  const rng = { seed: hashSeed(`street:${c.seed}:${c.day}`) || 1 };
  const n = random(rng) < 0.5 ? 1 : 2;
  const ids = ROSTER.map((o) => o.id);
  const spots = [...SPOT_IDS];
  const out: Hangout[] = [];
  for (let k = 0; k < n; k++) {
    const w = ids.map((id) => (ROSTER.find((o) => o.id === id)?.rival ? 3 : 1));
    let r = random(rng) * w.reduce((a, b) => a + b, 0);
    let pick = ids.length - 1;
    for (let i = 0; i < ids.length; i++) {
      r -= w[i];
      if (r < 0) {
        pick = i;
        break;
      }
    }
    const id = ids.splice(pick, 1)[0];
    const spot = spots.splice(Math.floor(random(rng) * spots.length), 1)[0];
    out.push({ id, spot, x: SPOTS[spot].x, y: SPOTS[spot].y });
  }
  return out;
}

/** Was ein Gegner unterwegs sagt: der gebuchte Gegner einen Vor-Kampf-Spruch, sonst einen Spruch für unterwegs. */
export function streetLine(c: CareerState, id: string): string {
  const o = ROSTER.find((r) => r.id === id);
  if (!o) return '';
  const lines = c.booked?.opponent === id ? o.lines.pre : o.lines.street;
  return lines[Math.floor(random({ seed: hashSeed(`street:${c.seed}:${c.day}:${id}`) }) * lines.length)];
}

export function nearHangout(hs: Hangout[], x: number, y: number): Hangout | null {
  let best: Hangout | null = null;
  let bestD = BUBBLE_RANGE;
  for (const h of hs) {
    const d = Math.hypot(h.x - x, h.y - y);
    if (d <= bestD) {
      bestD = d;
      best = h;
    }
  }
  return best;
}

const LOOPS = PATHS.map((pts) => {
  const segs = pts.map((a, i) => {
    const b = pts[(i + 1) % pts.length];
    return { a, b, len: Math.hypot(b.x - a.x, b.y - a.y) };
  });
  return { segs, total: segs.reduce((s, g) => s + g.len, 0) };
});

/** Position eines Passanten auf seiner Runde (geschlossener Weg, gleichmäßiges Tempo). */
export function pedestrianAt(i: number, t: number): { x: number; y: number; vx: number; vy: number } {
  const loop = LOOPS[i % LOOPS.length];
  let s = (((t * PED_SPEED + i * 397) % loop.total) + loop.total) % loop.total;
  for (const g of loop.segs) {
    if (s <= g.len) {
      const f = g.len ? s / g.len : 0;
      const dx = (g.b.x - g.a.x) / (g.len || 1), dy = (g.b.y - g.a.y) / (g.len || 1);
      return { x: g.a.x + (g.b.x - g.a.x) * f, y: g.a.y + (g.b.y - g.a.y) * f, vx: dx * PED_SPEED, vy: dy * PED_SPEED };
    }
    s -= g.len;
  }
  const a = loop.segs[0].a;
  return { x: a.x, y: a.y, vx: 0, vy: 0 };
}

const CROWD_WEEKDAY: Point[] = [{ x: 3160, y: 1950 }, { x: 3200, y: 2010 }, { x: 3490, y: 2020 }];
const CROWD_SATURDAY: Point[] = [
  { x: 3120, y: 2000 }, { x: 3250, y: 1990 }, { x: 3290, y: 2035 }, { x: 3375, y: 2025 }, { x: 3520, y: 1955 }, { x: 3565, y: 2010 },
];

/** Leute, die vor dem Underground warten (am Samstag mit Kampfabend mehr). */
export function crowdAt(saturday: boolean): Point[] {
  return saturday ? [...CROWD_WEEKDAY, ...CROWD_SATURDAY] : CROWD_WEEKDAY;
}

export function catAt(c: CareerState): Point {
  return CAT_SPOTS[hashSeed(`cat:${c.seed}:${c.day}`) % CAT_SPOTS.length];
}

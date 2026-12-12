import { BUILDINGS, DISTRICTS, WORLD_H, WORLD_W, buildingOf, obstacles, type DistrictId, type HubEntry, type Point } from './map';

/** Halbe Seitenlänge des Kollisions-Quadrats der Figur. */
export const WALKER_R = 14;
/** Höchsttempo in Pixeln pro Tick (3840 px in etwa 13 s). */
export const MAX_SPEED = 5;
const ACCEL = 0.7;
const BRAKE = 0.55;
/** So weit (in px) darf eine Kante überlappen, damit man um sie herumrutscht. */
const NUDGE = 8;
/** Tür-Bereich: so weit seitlich und vor der Tür zählt man als „davor“. */
export const DOOR_REACH = 60;
/** Startpunkt vor einer Tür (Abstand nach unten). */
const SPAWN_GAP = 34;

export type Facing = 'down' | 'up' | 'left' | 'right';

export interface Walker {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: Facing;
  /** Schrittphase für Arme und Beine. */
  phase: number;
}

export interface Dirs {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
}

export function spawnFor(e: HubEntry): Walker {
  const d = buildingOf(e).door!;
  return { x: d.x, y: d.y + SPAWN_GAP, vx: 0, vy: 0, dir: 'down', phase: 0 };
}

export function blocked(x: number, y: number): boolean {
  const l = x - WALKER_R, r = x + WALKER_R, t = y - WALKER_R, b = y + WALKER_R;
  if (l < 0 || t < 0 || r > WORLD_W || b > WORLD_H) return true;
  for (const o of obstacles()) {
    if (l < o.x + o.w && r > o.x && t < o.y + o.h && b > o.y) return true;
  }
  return false;
}

export function facingOf(vx: number, vy: number, prev: Facing): Facing {
  const ax = Math.abs(vx), ay = Math.abs(vy);
  if (ax < 1e-6 && ay < 1e-6) return prev;
  const h: Facing = vx > 0 ? 'right' : 'left';
  const v: Facing = vy > 0 ? 'down' : 'up';
  const eps = 0.01 * Math.max(ax, ay);
  if (ax > ay + eps) return h;
  if (ay > ax + eps) return v;
  return prev === h || prev === v ? prev : v;
}

/** Bewegt entlang einer Achse bis an ein Hindernis; gibt zurück, ob etwas im Weg war. */
function moveAxis(w: Walker, axis: 'x' | 'y', delta: number): boolean {
  if (delta === 0) return false;
  const tryAt = (v: number) => (axis === 'x' ? blocked(v, w.y) : blocked(w.x, v));
  const target = w[axis] + delta;
  if (!tryAt(target)) {
    w[axis] = target;
    return false;
  }
  const s = Math.sign(delta);
  let rest = Math.abs(delta);
  while (rest > 0) {
    const step = Math.min(1, rest);
    if (tryAt(w[axis] + s * step)) break;
    w[axis] += s * step;
    rest -= step;
  }
  return true;
}

/** Ist eine Achse blockiert, aber ein kleiner Schritt quer würde sie frei machen: dorthin rutschen. */
function nudge(w: Walker, axis: 'x' | 'y', s: number): void {
  const other = axis === 'x' ? 'y' : 'x';
  const free = (off: number) => {
    const p = { x: w.x, y: w.y };
    p[other] += off;
    p[axis] += s;
    return !blocked(p.x, p.y);
  };
  for (let k = 1; k <= NUDGE; k++) {
    for (const side of [-1, 1]) {
      if (!free(side * k)) continue;
      const shift = side * Math.min(2, k);
      const p = { x: w.x, y: w.y };
      p[other] += shift;
      if (!blocked(p.x, p.y)) w[other] = p[other];
      return;
    }
  }
}

export function stepWalker(w: Walker, d: Dirs): void {
  let tx = (d.right ? 1 : 0) - (d.left ? 1 : 0);
  let ty = (d.down ? 1 : 0) - (d.up ? 1 : 0);
  const len = Math.hypot(tx, ty);
  const input = len > 0;
  if (input) {
    tx = (tx / len) * MAX_SPEED;
    ty = (ty / len) * MAX_SPEED;
  }
  const dx = tx - w.vx, dy = ty - w.vy;
  const dl = Math.hypot(dx, dy);
  const rate = input ? ACCEL : BRAKE;
  if (dl <= rate) {
    w.vx = tx;
    w.vy = ty;
  } else {
    w.vx += (dx / dl) * rate;
    w.vy += (dy / dl) * rate;
  }
  const hitX = moveAxis(w, 'x', w.vx);
  if (hitX) w.vx = 0;
  const hitY = moveAxis(w, 'y', w.vy);
  if (hitY) w.vy = 0;
  const onlyX = tx !== 0 && ty === 0, onlyY = ty !== 0 && tx === 0;
  if (hitX && onlyX) nudge(w, 'x', Math.sign(tx));
  if (hitY && onlyY) nudge(w, 'y', Math.sign(ty));
  const sp = Math.hypot(w.vx, w.vy);
  if (sp > 0) w.phase += sp * 0.12;
  w.dir = facingOf(input ? tx : w.vx, input ? ty : w.vy, w.dir);
}

export function doorAt(x: number, y: number): HubEntry | null {
  let best: HubEntry | null = null;
  let bestD = Infinity;
  for (const b of BUILDINGS) {
    if (!b.entry || !b.door) continue;
    const ox = x - b.door.x, oy = y - b.door.y;
    if (Math.abs(ox) > DOOR_REACH || oy < 0 || oy > DOOR_REACH) continue;
    const dd = Math.hypot(ox, oy);
    if (dd < bestD) {
      bestD = dd;
      best = b.entry;
    }
  }
  return best;
}

export function districtAt(x: number, y: number): DistrictId {
  const cx = Math.max(0, Math.min(WORLD_W - 1, x)), cy = Math.max(0, Math.min(WORLD_H - 1, y));
  for (const d of DISTRICTS) {
    const r = d.rect;
    if (cx >= r.x && cx < r.x + r.w && cy >= r.y && cy < r.y + r.h) return d.id;
  }
  return 'wohnviertel';
}

const CELL = 16;
const GW = Math.ceil(WORLD_W / CELL), GH = Math.ceil(WORLD_H / CELL);
let grid: Uint8Array | null = null;

function walkGrid(): Uint8Array {
  if (grid) return grid;
  grid = new Uint8Array(GW * GH);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) grid[j * GW + i] = blocked(i * CELL + CELL / 2, j * CELL + CELL / 2) ? 0 : 1;
  return grid;
}

/** Nächste freie Zelle um einen Punkt (die Mitte der eigenen Zelle kann knapp im Hindernis liegen). */
function cellOf(p: Point, g: Uint8Array): number {
  const ci = Math.floor(p.x / CELL), cj = Math.floor(p.y / CELL);
  for (let r = 0; r <= 1; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
    const i = ci + di, j = cj + dj;
    if (i >= 0 && j >= 0 && i < GW && j < GH && g[j * GW + i]) return j * GW + i;
  }
  return -1;
}

/** Breitensuche über ein 16-px-Raster: Gibt es einen freien Weg von a nach b? */
export function reachable(from: Point, to: Point): boolean {
  const g = walkGrid();
  const s = cellOf(from, g), t = cellOf(to, g);
  if (s < 0 || t < 0) return false;
  const seen = new Uint8Array(GW * GH);
  const queue = new Int32Array(GW * GH);
  let head = 0, tail = 0;
  queue[tail++] = s;
  seen[s] = 1;
  while (head < tail) {
    const c = queue[head++];
    if (c === t) return true;
    const i = c % GW, j = (c - i) / GW;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di, nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= GW || nj >= GH) continue;
      const n = nj * GW + ni;
      if (seen[n] || !g[n]) continue;
      seen[n] = 1;
      queue[tail++] = n;
    }
  }
  return false;
}

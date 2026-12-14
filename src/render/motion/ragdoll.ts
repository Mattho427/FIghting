import { POSES } from '../poses';
import { BONES, P, SEGMENTS, lerpAngle, solvePose, type Pose, type Vec } from '../skeleton';
import type { HitClass } from './reaction';

/**
 * Gliederpuppe für den Sturz (nur fürs Bild): Punkte mit Abstandsbedingungen (Verlet), Schwerkraft,
 * Boden mit Reibung. Gerechnet im Posen-Raum: x nach vorn (Blickrichtung), y nach unten, Boden bei y = 0.
 */

type PointId = 'pelvis' | 'neck' | 'head' | 'elbowN' | 'handN' | 'elbowF' | 'handF' | 'kneeN' | 'footN' | 'kneeF' | 'footF';
const IDS: PointId[] = ['pelvis', 'neck', 'head', 'elbowN', 'handN', 'elbowF', 'handF', 'kneeN', 'footN', 'kneeF', 'footF'];

/** Abstand vom Punkt zum Boden (Dicke des Körperteils). */
const RADIUS: Record<PointId, number> = {
  pelvis: 12, neck: 8, head: BONES.headR, elbowN: 5, handN: 5, elbowF: 5, handF: 5, kneeN: 6, footN: 4, kneeF: 6, footF: 4,
};

const GRAVITY = 0.55;
const DAMP = 0.985;
/** Dämpfung, wenn er liegt (ab PULL_FROM, über 20 Ticks eingeblendet). */
const SETTLE_DAMP = 0.88;
const FRICTION = 0.6;
const ITER = 5;
/** Ab hier zieht die Puppe sanft in eine ordentliche Liegehaltung (bis MAX_PULL). */
const PULL_FROM = 24;
const PULL_RATE = 0.0025;
const MAX_PULL = 0.07;
/** Schneller dreht sich kein Glied im Bild (Grad je Tick). */
const MAX_TURN = 28;
/** Rückenlage wie POSES.down, nur mit den Armen neben dem Körper statt im Boden. */
const FACE_UP = { ...POSES.down, a: { ...POSES.down.a, uArmN: 15, fArmN: 2, uArmF: 28, fArmF: 8 } };
/** Bauchlage (nach vorn gefallen): Kopf vorn, Arme neben dem Kopf, Unterschenkel leicht angehoben. */
const FACE_DOWN = P(0, -12, 2, 10, 75, 15, 100, 25, 178, 196, 183, 190);

/** So weit (px) darf das Knie hinter der Linie Hüfte–Fuß liegen. */
const KNEE_SLACK = 3;
const REST_SPEED = 0.06;
const REST_TICKS = 12;

interface Pt { x: number; y: number; px: number; py: number }
interface Stick { a: PointId; b: PointId; len: number; min?: number }

/** Anfangsgeschwindigkeiten (px je Tick, Posen-Raum) je Trefferart: der Gegner steht vorn (+x). */
function kick(cls: HitClass, strength: number): Partial<Record<PointId, Vec>> {
  const m = 0.6 + Math.min(8, Math.max(0, strength)) / 10;
  switch (cls) {
    case 'straight':
      return { head: { x: -6 * m, y: -1 * m }, neck: { x: -4 * m, y: -0.5 * m }, handN: { x: -2 * m, y: -2 * m }, handF: { x: -2 * m, y: -1.5 * m } };
    case 'hook':
      return { head: { x: -5 * m, y: 0.5 * m }, neck: { x: -3 * m, y: 0 }, handN: { x: -4 * m, y: -3 * m }, handF: { x: 3 * m, y: -2 * m }, pelvis: { x: 1 * m, y: 0 } };
    case 'body':
      return { pelvis: { x: -2.5 * m, y: 0 }, neck: { x: 1.5 * m, y: 1.5 * m }, head: { x: 2 * m, y: 2 * m }, handN: { x: 1 * m, y: 2 * m } };
    case 'low':
      return { footN: { x: -6 * m, y: -2 * m }, kneeN: { x: -4 * m, y: -1 * m }, footF: { x: -3 * m, y: -1 * m }, head: { x: 2 * m, y: 0 }, neck: { x: 1.5 * m, y: 0 } };
  }
}

const deg = (r: number) => (r * 180) / Math.PI;
const angle = (a: Vec, b: Vec) => deg(Math.atan2(b.y - a.y, b.x - a.x));

export class Ragdoll {
  private readonly p: Record<PointId, Pt>;
  private readonly sticks: Stick[];
  private t = 0;
  private still = 0;
  private shown: Pose;
  /** Liegehaltung, in die die Puppe am Ende sinkt (seitenverkehrt, wenn er nach vorn gefallen ist). */
  private goal: Record<PointId, Vec> | null = null;
  /** Ab diesem Tick sinkt er in die Liegehaltung. */
  private readonly from: number;

  constructor(start: Pose, hit: { cls: HitClass; strength: number } | null) {
    const j = solvePose(start, 0, 0, 1);
    // was im Boden steckt, auf den Boden legen (die Stäbe richten die Längen danach)
    const p = {} as Record<PointId, Pt>;
    for (const id of IDS) {
      const y = Math.min(j[id].y, -RADIUS[id]);
      p[id] = { x: j[id].x, y, px: j[id].x, py: y };
    }
    if (hit) {
      for (const [id, v] of Object.entries(kick(hit.cls, hit.strength)) as [PointId, Vec][]) {
        p[id].px -= v.x;
        p[id].py -= v.y;
      }
    }
    this.p = p;
    // ohne Treffer liegt er schon: gleich voll in die Liegehaltung und gedämpft
    this.from = hit ? PULL_FROM : -40;
    const S = (a: PointId, b: PointId, len: number): Stick => ({ a, b, len });
    const arm = (e: 'elbowN' | 'elbowF') => Math.hypot(j.shoulder.x - j.neck.x, j.shoulder.y - j.neck.y) > 0
      ? Math.hypot(j[e].x - j.neck.x, j[e].y - j.neck.y) : BONES.uArm;
    this.sticks = [
      S('pelvis', 'neck', BONES.torso), S('neck', 'head', BONES.neck),
      S('neck', 'elbowN', arm('elbowN')), S('elbowN', 'handN', BONES.fArm), S('neck', 'elbowF', arm('elbowF')), S('elbowF', 'handF', BONES.fArm),
      S('pelvis', 'kneeN', BONES.thigh), S('kneeN', 'footN', BONES.shin), S('pelvis', 'kneeF', BONES.thigh), S('kneeF', 'footF', BONES.shin),
      // Wirbelsäule bleibt halbwegs gerade, Beine klappen nicht ganz zusammen
      { a: 'pelvis', b: 'head', len: BONES.torso + BONES.neck, min: BONES.torso + BONES.neck - 5 },
      { a: 'pelvis', b: 'footN', len: BONES.thigh + BONES.shin, min: 45 },
      { a: 'pelvis', b: 'footF', len: BONES.thigh + BONES.shin, min: 45 },
    ];
    this.shown = this.ground(this.solve());
  }

  /** Die Punkte (Posen-Raum), z. B. für Tests. */
  points(): Record<PointId, Vec> {
    return Object.fromEntries(IDS.map((id) => [id, { x: this.p[id].x, y: this.p[id].y }])) as Record<PointId, Vec>;
  }

  get resting(): boolean {
    return this.still >= REST_TICKS;
  }

  step(): void {
    this.t++;
    const p = this.p;
    const before = IDS.map((id) => [p[id].x, p[id].y]);
    const settle = Math.min(1, Math.max(0, (this.t - this.from) / 20));
    const damp = DAMP + (SETTLE_DAMP - DAMP) * settle;
    for (const id of IDS) {
      const q = p[id];
      const vx = (q.x - q.px) * damp;
      const vy = (q.y - q.py) * damp + GRAVITY;
      q.px = q.x;
      q.py = q.y;
      q.x += vx;
      q.y += vy;
    }
    this.pull();
    for (let i = 0; i < ITER; i++) {
      for (const s of this.sticks) this.satisfy(s);
      this.floor();
    }
    this.knees();
    // echte Bewegung in diesem Tick (die Vorlage px/py ändern Boden und Reibung)
    let fastest = 0;
    IDS.forEach((id, i) => (fastest = Math.max(fastest, Math.hypot(p[id].x - before[i][0], p[id].y - before[i][1]))));
    this.still = fastest < REST_SPEED ? this.still + 1 : 0;
    this.shown = this.ground(this.limit(this.solve()));
  }

  pose(): Pose {
    return { x: this.shown.x, y: this.shown.y, a: { ...this.shown.a } };
  }

  private satisfy(s: Stick): void {
    const a = this.p[s.a];
    const b = this.p[s.b];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 1e-6;
    let goal = s.len;
    if (s.min !== undefined) {
      if (d >= s.min && d <= s.len) return;
      goal = d < s.min ? s.min : s.len;
    }
    const k = (d - goal) / d / 2;
    a.x += dx * k;
    a.y += dy * k;
    b.x -= dx * k;
    b.y -= dy * k;
  }

  private floor(): void {
    for (const id of IDS) {
      const q = this.p[id];
      const lim = -RADIUS[id];
      if (q.y > lim) {
        q.y = lim;
        // Reibung: am Boden rutscht nichts weit
        q.px = q.x - (q.x - q.px) * FRICTION;
        if (q.py < q.y) q.py = q.y;
      }
    }
  }

  /** Knie knicken nur nach vorn ein: liegt eins hinter der Linie Hüfte–Fuß, wird es bis an die Linie geschoben. */
  private knees(): void {
    for (const [knee, foot] of [['kneeN', 'footN'], ['kneeF', 'footF']] as const) {
      const h = this.p.pelvis;
      const k = this.p[knee];
      const f = this.p[foot];
      const lx = f.x - h.x;
      const ly = f.y - h.y;
      const len = Math.hypot(lx, ly) || 1;
      // Abstand des Knies hinter der Linie (positiv = falsche Seite)
      const behind = (lx * (k.y - h.y) - ly * (k.x - h.x)) / len;
      if (behind <= KNEE_SLACK) continue;
      const push = behind - KNEE_SLACK;
      // Normale zur falschen Seite ist (-ly, lx)/len; dagegen schieben
      k.x += (ly / len) * push;
      k.y -= (lx / len) * push;
    }
  }

  /** Spät im Sturz sanft in eine Liegehaltung ziehen (je nachdem, wohin der Kopf gefallen ist). Zieht Lage und
   *  wie eine weiche Feder; die Dämpfung nimmt ab hier zu, damit er nicht nachwippt. */
  private pull(): void {
    if (this.t < this.from) return;
    const p = this.p;
    if (!this.goal) {
      const target: Pose = { ...(p.head.x > p.pelvis.x ? FACE_DOWN : FACE_UP), x: 0 };
      const g = solvePose(target, p.pelvis.x, 0, 1);
      this.goal = Object.fromEntries(IDS.map((id) => [id, { x: g[id].x, y: Math.min(g[id].y, -RADIUS[id]) }])) as Record<PointId, Vec>;
    }
    const k = Math.min(MAX_PULL, (this.t - this.from) * PULL_RATE);
    for (const id of IDS) {
      const q = p[id];
      const g = this.goal[id];
      q.x += (g.x - q.x) * k;
      q.y += (g.y - q.y) * k;
    }
  }

  /** Was gezeichnet wird, liegt nie unter dem Boden (auch Zehen nicht). */
  private ground(pose: Pose): Pose {
    const j = solvePose(pose, 0, 0, 1);
    const low = Math.max(j.footN.y, j.footF.y, j.toeN.y, j.toeF.y, j.handN.y, j.handF.y, j.head.y + BONES.headR - RADIUS.head, j.kneeN.y, j.kneeF.y, j.elbowN.y, j.elbowF.y, j.neck.y, j.pelvis.y);
    return low > 0 ? { ...pose, y: pose.y - low } : pose;
  }

  /** Punkte → Haltung (Winkel wie im Zeichnen). */
  private solve(): Pose {
    const p = this.p;
    const torso = angle(p.pelvis, p.neck);
    const tr = (torso * Math.PI) / 180;
    const shoulder = { x: p.neck.x - Math.cos(tr) * BONES.shoulderDrop, y: p.neck.y - Math.sin(tr) * BONES.shoulderDrop };
    return {
      x: p.pelvis.x,
      y: p.pelvis.y,
      a: {
        torso,
        head: angle(p.neck, p.head),
        uArmN: angle(shoulder, p.elbowN), fArmN: angle(p.elbowN, p.handN),
        uArmF: angle(shoulder, p.elbowF), fArmF: angle(p.elbowF, p.handF),
        thighN: angle(p.pelvis, p.kneeN), shinN: angle(p.kneeN, p.footN),
        thighF: angle(p.pelvis, p.kneeF), shinF: angle(p.kneeF, p.footF),
      },
    };
  }

  /** Kein Glied dreht sich im Bild schneller als MAX_TURN (Grad je Tick). */
  private limit(next: Pose): Pose {
    const a = { ...next.a };
    for (const k of SEGMENTS) {
      const prev = this.shown.a[k];
      const d = lerpAngle(prev, a[k], 1) - prev;
      a[k] = Math.abs(d) > MAX_TURN ? prev + Math.sign(d) * MAX_TURN : prev + d;
    }
    return { x: next.x, y: next.y, a };
  }
}

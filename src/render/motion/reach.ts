import type { StrikeHeight } from '../../sim/types';
import { BONES, lerpAngle, solvePose, type Joints, type Pose, type SegmentId, type Vec } from '../skeleton';

/**
 * Treffer-IK: Faust bzw. Fuß landet im Treffermoment am Ziel, im Clinch liegen die Hände am Gegner.
 * Nachbearbeitung der gezeigten Haltung (Bild), die Simulation bleibt unberührt.
 */

/** Techniken ohne Treffer-IK (Ellbogen und Knie treffen mit dem Gelenk, Bodenschläge haben eigene Haltungen). */
export const NO_REACH = new Set(['elbow', 'knee', 'gnpLight', 'gnpHeavy']);

/** So viele Bilder vor dem Treffer beginnt die IK einzublenden, so viele nach dem Treffer klingt sie aus. */
const REACH_IN = 3;
const REACH_OUT = 5;
/** Bis so weit (px) außer Reichweite streckt sich das Glied ganz zum Ziel, danach blendet die IK über REACH_FADE aus. */
const REACH_SLACK = 20;
const REACH_FADE = 20;

const deg = (r: number) => (r * 180) / Math.PI;
const rad = (d: number) => (d * Math.PI) / 180;

/**
 * Zwei Knochen (Länge l1, l2) von `root` so drehen, dass ihr Ende `target` erreicht (Posen-Raum, Grad).
 * `bend` wählt die Knickrichtung; unerreichbare Ziele: ganz gestreckt in ihre Richtung.
 */
export function twoBone(root: Vec, target: Vec, l1: number, l2: number, bend: 1 | -1): { a1: number; a2: number } {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const raw = Math.hypot(dx, dy);
  const base = raw > 1e-6 ? Math.atan2(dy, dx) : Math.PI / 2;
  const d = Math.max(Math.abs(l1 - l2) + 1e-3, Math.min(l1 + l2, raw));
  if (d >= l1 + l2 - 1e-6) return { a1: deg(base), a2: deg(base) };
  const cos = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const alpha = Math.acos(Math.max(-1, Math.min(1, cos)));
  const a1 = base - bend * alpha;
  const jx = root.x + l1 * Math.cos(a1);
  const jy = root.y + l1 * Math.sin(a1);
  const ex = root.x + d * Math.cos(base);
  const ey = root.y + d * Math.sin(base);
  return { a1: deg(a1), a2: deg(Math.atan2(ey - jy, ex - jx)) };
}

/** Gewicht der Treffer-IK im Bild `frame` eines Schlags: blendet vor dem Treffer ein, hält im Treffer, klingt danach aus. */
export function reachWeight(frame: number, startup: number, active: number, total: number): number {
  const activeEnd = startup + active;
  if (frame >= startup && frame < activeEnd) return 1;
  if (frame < startup) return Math.max(0, 1 - (startup - frame) / (REACH_IN + 1));
  const out = Math.min(REACH_OUT, Math.max(1, total - activeEnd));
  return Math.max(0, 1 - (frame - activeEnd + 1) / (out + 1));
}

export type Limb = 'armN' | 'armF' | 'legN' | 'legF';

const SEGS: Record<Limb, [SegmentId, SegmentId]> = {
  armN: ['uArmN', 'fArmN'], armF: ['uArmF', 'fArmF'], legN: ['thighN', 'shinN'], legF: ['thighF', 'shinF'],
};

/** Welches Glied ein Segment bewegt. */
export function limbOf(seg: SegmentId): Limb | null {
  for (const [l, [a, b]] of Object.entries(SEGS) as [Limb, [SegmentId, SegmentId]][]) if (seg === a || seg === b) return l;
  return null;
}

/** Knickrichtung (für twoBone), wie sie das Glied in der Haltung `ref` hat (Ellbogen/Knie links oder rechts der Linie). */
export function bendOf(ref: Pose, limb: Limb): 1 | -1 {
  const j = solvePose(ref, 0, 0, 1);
  const arm = limb === 'armN' || limb === 'armF';
  const n = limb.endsWith('N');
  const root = arm ? j.shoulder : j.pelvis;
  const mid = arm ? (n ? j.elbowN : j.elbowF) : n ? j.kneeN : j.kneeF;
  const tip = arm ? (n ? j.handN : j.handF) : n ? j.footN : j.footF;
  const cross = (tip.x - root.x) * (mid.y - root.y) - (tip.y - root.y) * (mid.x - root.x);
  return cross < 0 ? 1 : -1;
}

/**
 * Glied (Arm über die Schulter, Bein über das Becken) so drehen, dass seine Spitze den Punkt `target`
 * (Bildschirm) erreicht; `w` mischt zwischen gezeigter Haltung (0) und IK (1). Liegt das Ziel weit außer
 * Reichweite, bleibt die Haltung (ein Schlag ins Leere behält seine Form); knapp daneben streckt sich das Glied ganz hin.
 */
export function reachLimb(pose: Pose, ax: number, ay: number, mirror: 1 | -1, limb: Limb, target: Vec, w: number, bend: 1 | -1): Pose {
  if (w <= 0) return pose;
  const [s1, s2] = SEGS[limb];
  const arm = limb === 'armN' || limb === 'armF';
  const l1 = arm ? BONES.uArm : BONES.thigh;
  const l2 = arm ? BONES.fArm : BONES.shin;
  const j = solvePose(pose, 0, 0, 1);
  const root = arm ? j.shoulder : j.pelvis;
  // Bildschirm → Posen-Raum (x nach vorn, Boden bei 0)
  const t = { x: (target.x - ax) * mirror, y: target.y - ay };
  const over = Math.hypot(t.x - root.x, t.y - root.y) - (l1 + l2);
  const k = w * Math.max(0, Math.min(1, 1 - (over - REACH_SLACK) / REACH_FADE));
  if (k <= 0) return pose;
  const r = twoBone(root, t, l1, l2, bend);
  // Gelenkpunkte mischen statt Winkel: stetig, auch wenn Haltung und IK fast entgegengesetzt stehen
  const n = limb.endsWith('N');
  const e0 = arm ? (n ? j.elbowN : j.elbowF) : n ? j.kneeN : j.kneeF;
  const h0 = arm ? (n ? j.handN : j.handF) : n ? j.footN : j.footF;
  const e1 = { x: root.x + l1 * Math.cos(rad(r.a1)), y: root.y + l1 * Math.sin(rad(r.a1)) };
  const h1 = { x: e1.x + l2 * Math.cos(rad(r.a2)), y: e1.y + l2 * Math.sin(rad(r.a2)) };
  const e = { x: e0.x + (e1.x - e0.x) * k, y: e0.y + (e1.y - e0.y) * k };
  const h = { x: h0.x + (h1.x - h0.x) * k, y: h0.y + (h1.y - h0.y) * k };
  const a1 = deg(Math.atan2(e.y - root.y, e.x - root.x));
  const a2 = deg(Math.atan2(h.y - e.y, h.x - e.x));
  // in der Nähe der bisherigen Winkel bleiben (keine Sprünge um 360°)
  return { ...pose, a: { ...pose.a, [s1]: lerpAngle(pose.a[s1], a1, 1), [s2]: lerpAngle(pose.a[s2], a2, 1) } };
}

/** Trefferpunkt am Gegner (Bildschirm): Kopfoberfläche, Rippen oder Oberschenkel, jeweils auf der Seite des Schlagenden. */
export function strikeTarget(opp: Joints, from: Vec, height: StrikeHeight): Vec {
  const toward = (c: Vec, r: number): Vec => {
    const dx = from.x - c.x;
    const dy = from.y - c.y;
    const d = Math.hypot(dx, dy) || 1;
    return { x: c.x + (dx / d) * r, y: c.y + (dy / d) * r };
  };
  if (height === 'high') return toward(opp.head, BONES.headR);
  if (height === 'mid') {
    const ribs = { x: opp.pelvis.x + (opp.neck.x - opp.pelvis.x) * 0.6, y: opp.pelvis.y + (opp.neck.y - opp.pelvis.y) * 0.6 };
    return toward(ribs, 12);
  }
  const thigh = { x: (opp.pelvis.x + opp.kneeN.x) / 2, y: (opp.pelvis.y + opp.kneeN.y) / 2 };
  return toward(thigh, 8);
}

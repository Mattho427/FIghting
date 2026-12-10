export type SegmentId = 'torso' | 'head' | 'uArmN' | 'fArmN' | 'uArmF' | 'fArmF' | 'thighN' | 'shinN' | 'thighF' | 'shinF';

export const SEGMENTS: SegmentId[] = ['torso', 'head', 'uArmN', 'fArmN', 'uArmF', 'fArmF', 'thighN', 'shinN', 'thighF', 'shinF'];

/**
 * Körperhaltung. x/y: Becken relativ zum Anker (y nach unten, Boden = 0).
 * Winkel in Grad, absolut, für Blick nach rechts: 0 = vorwärts, 90 = nach unten, -90 = nach oben.
 */
export interface Pose {
  x: number;
  y: number;
  a: Record<SegmentId, number>;
}

export interface Vec {
  x: number;
  y: number;
}

export interface Joints {
  pelvis: Vec;
  neck: Vec;
  shoulder: Vec;
  head: Vec;
  elbowN: Vec;
  handN: Vec;
  elbowF: Vec;
  handF: Vec;
  kneeN: Vec;
  footN: Vec;
  toeN: Vec;
  kneeF: Vec;
  footF: Vec;
  toeF: Vec;
  mirror: 1 | -1;
  /** Blickwinkel des Kopfes in Bildschirmkoordinaten (Grad). */
  headAngle: number;
  torsoAngle: number;
}

export const BONES = {
  torso: 70,
  neck: 17,
  headR: 14,
  uArm: 36,
  fArm: 34,
  thigh: 50,
  shin: 50,
  foot: 16,
  shoulderDrop: 7,
};

const RAD = Math.PI / 180;

function step(from: Vec, angle: number, len: number, mirror: 1 | -1): Vec {
  return { x: from.x + Math.cos(angle * RAD) * len * mirror, y: from.y + Math.sin(angle * RAD) * len };
}

export function solvePose(p: Pose, ax: number, ay: number, mirror: 1 | -1): Joints {
  const a = p.a;
  const pelvis = { x: ax + p.x * mirror, y: ay + p.y };
  const neck = step(pelvis, a.torso, BONES.torso, mirror);
  const shoulder = step(neck, a.torso, -BONES.shoulderDrop, mirror);
  const head = step(neck, a.head, BONES.neck, mirror);
  const elbowN = step(shoulder, a.uArmN, BONES.uArm, mirror);
  const handN = step(elbowN, a.fArmN, BONES.fArm, mirror);
  const elbowF = step(shoulder, a.uArmF, BONES.uArm, mirror);
  const handF = step(elbowF, a.fArmF, BONES.fArm, mirror);
  const kneeN = step(pelvis, a.thighN, BONES.thigh, mirror);
  const footN = step(kneeN, a.shinN, BONES.shin, mirror);
  const toeN = step(footN, a.shinN - 90, BONES.foot, mirror);
  const kneeF = step(pelvis, a.thighF, BONES.thigh, mirror);
  const footF = step(kneeF, a.shinF, BONES.shin, mirror);
  const toeF = step(footF, a.shinF - 90, BONES.foot, mirror);
  const headAngle = mirror === 1 ? a.head : 180 - a.head;
  const torsoAngle = mirror === 1 ? a.torso : 180 - a.torso;
  return { pelvis, neck, shoulder, head, elbowN, handN, elbowF, handF, kneeN, footN, toeN, kneeF, footF, toeF, mirror, headAngle, torsoAngle };
}

export function lerpAngle(a: number, b: number, t: number): number {
  let d = (((b - a) % 360) + 540) % 360 - 180;
  if (d === -180) d = 180;
  return a + d * t;
}

export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  const out = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, a: { ...a.a } };
  for (const k of SEGMENTS) out.a[k] = lerpAngle(a.a[k], b.a[k], t);
  return out;
}

/** Kurzschreibweise: Becken x,y und zehn Winkel. */
export function P(x: number, y: number, torso: number, head: number, uArmN: number, fArmN: number, uArmF: number, fArmF: number,
  thighN: number, shinN: number, thighF: number, shinF: number): Pose {
  return { x, y, a: { torso, head, uArmN, fArmN, uArmF, fArmF, thighN, shinN, thighF, shinF } };
}

/** Setzt das Becken so, dass der tiefste Fuß auf dem Boden steht. */
export function grounded(p: Pose): Pose {
  const j = solvePose(p, 0, 0, 1);
  const low = Math.max(j.footN.y, j.footF.y);
  return { ...p, y: p.y - low };
}

export function withAngles(p: Pose, o: Partial<Record<SegmentId, number>>, dx = 0, dy = 0): Pose {
  return { x: p.x + dx, y: p.y + dy, a: { ...p.a, ...o } };
}

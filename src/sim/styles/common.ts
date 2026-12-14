import type { MoveDef, TakedownDef } from '../types';

type MoveOverrides = Partial<MoveDef>;

export function mv(base: MoveDef, o: MoveOverrides = {}): MoveDef {
  return { ...base, ...o };
}

// Grundtechniken. Stile übernehmen sie und passen Werte an.
export const JAB: MoveDef = {
  id: 'jab', name: 'Jab', kind: 'punch', height: 'high',
  startup: 6, active: 3, recovery: 11, reach: 96, damage: 4, daze: 5, stamina: 3,
  hitstun: 14, blockstun: 9, lunge: 8, anim: 'jab',
};
export const CROSS: MoveDef = {
  id: 'cross', name: 'Cross', kind: 'punch', height: 'high',
  startup: 10, active: 3, recovery: 16, reach: 92, damage: 9, daze: 14, stamina: 6,
  hitstun: 20, blockstun: 12, lunge: 10, anim: 'cross',
};
export const HOOK: MoveDef = {
  id: 'hook', name: 'Haken', kind: 'punch', height: 'high',
  startup: 11, active: 3, recovery: 17, reach: 76, damage: 10, daze: 18, stamina: 7,
  hitstun: 22, blockstun: 12, lunge: 6, anim: 'hook',
  arc: true,
};
export const BODY_HOOK: MoveDef = {
  id: 'bodyHook', name: 'Körperhaken', kind: 'punch', height: 'mid',
  startup: 10, active: 3, recovery: 16, reach: 74, damage: 8, daze: 4, stamina: 6,
  hitstun: 20, blockstun: 11, lunge: 6, anim: 'bodyHook',
  arc: true,
};
export const UPPERCUT: MoveDef = {
  id: 'uppercut', name: 'Uppercut', kind: 'punch', height: 'high',
  startup: 12, active: 3, recovery: 18, reach: 66, damage: 11, daze: 20, stamina: 7,
  hitstun: 24, blockstun: 12, lunge: 4, anim: 'uppercut',
};
export const OVERHAND: MoveDef = {
  id: 'overhand', name: 'Overhand', kind: 'punch', height: 'high',
  startup: 14, active: 3, recovery: 20, reach: 88, damage: 10, daze: 15, stamina: 8,
  hitstun: 22, blockstun: 12, lunge: 14, anim: 'overhand',
  arc: true,
};
export const ROUNDHOUSE: MoveDef = {
  id: 'roundhouse', name: 'Roundhouse Kick', kind: 'kick', height: 'high',
  startup: 16, active: 4, recovery: 22, reach: 122, damage: 13, daze: 22, stamina: 10,
  hitstun: 26, blockstun: 14, lunge: 6, anim: 'roundhouse',
  arc: true,
};
export const LOW_KICK: MoveDef = {
  id: 'lowKick', name: 'Low Kick', kind: 'kick', height: 'low',
  startup: 12, active: 3, recovery: 18, reach: 108, damage: 8, daze: 2, stamina: 7,
  hitstun: 16, blockstun: 10, lunge: 4, anim: 'lowKick',
  arc: true,
};
export const TEEP: MoveDef = {
  id: 'teep', name: 'Teep', kind: 'kick', height: 'mid',
  startup: 11, active: 4, recovery: 18, reach: 118, damage: 5, daze: 3, stamina: 6,
  hitstun: 18, blockstun: 12, lunge: 2, push: 60, anim: 'teep',
};
export const CLINCH_PUNCH: MoveDef = {
  id: 'clinchPunch', name: 'Kurzer Schlag', kind: 'punch', height: 'high',
  startup: 6, active: 3, recovery: 10, reach: 70, damage: 3, daze: 5, stamina: 3,
  hitstun: 12, blockstun: 8, lunge: 0, anim: 'clinchPunch',
};
export const CLINCH_UPPERCUT: MoveDef = {
  id: 'clinchUppercut', name: 'Uppercut', kind: 'punch', height: 'high',
  startup: 10, active: 3, recovery: 14, reach: 70, damage: 7, daze: 12, stamina: 5,
  hitstun: 18, blockstun: 10, lunge: 0, anim: 'clinchUppercut',
};
export const KNEE: MoveDef = {
  id: 'knee', name: 'Knie', kind: 'knee', height: 'mid',
  startup: 12, active: 4, recovery: 16, reach: 70, damage: 6, daze: 6, stamina: 6,
  hitstun: 18, blockstun: 10, lunge: 0, anim: 'knee',
};
export const ELBOW: MoveDef = {
  id: 'elbow', name: 'Ellbogen', kind: 'elbow', height: 'high',
  startup: 10, active: 3, recovery: 16, reach: 70, damage: 9, daze: 15, stamina: 6,
  hitstun: 20, blockstun: 11, lunge: 0, anim: 'elbow',
  arc: true,
};

export function td(o: Partial<TakedownDef> & Pick<TakedownDef, 'id' | 'name' | 'result'>): TakedownDef {
  return {
    kind: 'takedown', startup: 20, range: 88, lunge: 40, damage: 3, stamina: 10, anim: 'shoot',
    ...o,
  };
}

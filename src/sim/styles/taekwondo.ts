import type { StyleDef } from '../types';
import { CLINCH_PUNCH, CLINCH_UPPERCUT, JAB, KNEE, ROUNDHOUSE, TEEP, mv, td } from './common';

export const taekwondo: StyleDef = {
  id: 'taekwondo',
  name: 'Taekwondo',
  description: 'Fast nur Beine: schnelle Halbkreistritte, Drehtritt und Axttritt. Die Hände bleiben unten.',
  stats: {
    power: 80, speed: 90, footwork: 90, headMovement: 70, clinch: 34, takedown: 10, tdDefense: 56,
    throws: 15, groundOffense: 15, groundDefense: 22, submissions: 5, cardio: 86,
  },
  moves: {
    j: mv(JAB, { id: 'jireugi', name: 'Jireugi', damage: 3, daze: 4 }),
    k: mv(ROUNDHOUSE, { id: 'dollyeoChagi', name: 'Dollyeo-Chagi', startup: 11, recovery: 18, reach: 124, damage: 12, daze: 18, stamina: 8 }),
    l: mv(ROUNDHOUSE, { id: 'dwiHuryeoChagi', name: 'Dwi-Huryeo-Chagi', anim: 'spinKick', spin: true, startup: 18, recovery: 26,
      reach: 128, damage: 14, daze: 27, stamina: 12, lunge: 8 }),
    downK: mv(TEEP, { id: 'yeopChagi', name: 'Yeop-Chagi', anim: 'teep', damage: 8, daze: 4, push: 70, reach: 124 }),
    downL: mv(ROUNDHOUSE, { id: 'naeryeoChagi', name: 'Naeryeo-Chagi', anim: 'axeKick', arc: false, startup: 17, reach: 112,
      damage: 12, daze: 24, stamina: 11 }),
    clinchJ: mv(CLINCH_PUNCH, { damage: 2 }),
    clinchK: mv(CLINCH_UPPERCUT, { damage: 5, daze: 8 }),
    clinchL: mv(KNEE, { damage: 6 }),
  },
  grappling: {
    shoot: td({ id: 'desperateShoot', name: 'Wilder Takedown', kind: 'shoot', startup: 24, range: 84, lunge: 40,
      result: { position: 'closedGuard', attackerTop: true } }),
    clinchTakedown: td({ id: 'shove', name: 'Umreißen', startup: 22, range: 70, lunge: 0,
      result: { position: 'closedGuard', attackerTop: true }, anim: 'bodyLock' }),
    canPullGuard: false,
  },
  submissions: [],
  stance: 'taekwondo',
  outfit: {
    top: 'tee', topColor: '#f5f5f5', accent: '#111111', bottom: 'longPants', bottomColor: '#f5f5f5', belt: true,
    skin: '#e6b38f', hair: '#111111',
  },
  altColors: { topColor: '#c62828', bottomColor: '#c62828', accent: '#1565c0' },
  ai: { preferredRange: 116, aggression: 0.55, grappleBias: 0.02, groundStrikeBias: 0.65, subBias: 0.02, standUpBias: 0.92 },
};

import type { StyleDef } from '../types';
import { CLINCH_PUNCH, CLINCH_UPPERCUT, JAB, KNEE, OVERHAND, mv, td } from './common';

export const wrestling: StyleDef = {
  id: 'wrestling',
  name: 'Ringen',
  description: 'Bringt jeden zu Boden und hält ihn dort. Kaum Schlagtechnik, enorme Kondition.',
  stats: {
    power: 70, speed: 65, footwork: 68, headMovement: 45, clinch: 82, takedown: 95, tdDefense: 92,
    throws: 62, groundOffense: 75, groundDefense: 70, submissions: 30, cardio: 92,
  },
  moves: {
    j: mv(JAB, { damage: 3, daze: 4 }),
    k: mv(OVERHAND, { damage: 8, daze: 12 }),
    l: null,
    downK: null,
    downL: null,
    clinchJ: mv(CLINCH_PUNCH, { damage: 3 }),
    clinchK: mv(CLINCH_UPPERCUT, { damage: 6, daze: 10 }),
    clinchL: mv(KNEE, { damage: 5 }),
  },
  grappling: {
    shoot: td({ id: 'doubleLeg', name: 'Double Leg', kind: 'shoot', startup: 16, range: 96, lunge: 56, damage: 5,
      result: { position: 'halfGuard', attackerTop: true } }),
    clinchTakedown: td({ id: 'bodyLock', name: 'Body Lock', startup: 18, range: 70, lunge: 0, damage: 6,
      result: { position: 'sideControl', attackerTop: true }, anim: 'bodyLock' }),
    canPullGuard: false,
  },
  submissions: ['kimura'],
  stance: 'wrestling',
  outfit: {
    top: 'singlet', topColor: '#283593', accent: '#ffeb3b', bottom: 'singlet', bottomColor: '#283593',
    skin: '#f0c19c', hair: '#8a5a2b',
  },
  altColors: { topColor: '#c62828', bottomColor: '#c62828', accent: '#ffffff' },
  ai: { preferredRange: 80, aggression: 0.35, grappleBias: 0.6, groundStrikeBias: 0.7, subBias: 0.15, standUpBias: 0.1 },
};

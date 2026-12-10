import type { StyleDef } from '../types';
import { CLINCH_PUNCH, CLINCH_UPPERCUT, JAB, KNEE, OVERHAND, TEEP, mv, td } from './common';

export const bjj: StyleDef = {
  id: 'bjj',
  name: 'BJJ',
  description: 'Will auf den Boden. Guard ziehen, Positionen und Submissions. Im Stand schwach.',
  stats: {
    power: 35, speed: 50, footwork: 50, headMovement: 30, clinch: 60, takedown: 40, tdDefense: 50,
    throws: 40, groundOffense: 88, groundDefense: 90, submissions: 90, cardio: 78,
  },
  moves: {
    j: mv(JAB, { damage: 3, daze: 3 }),
    k: mv(OVERHAND, { damage: 7, daze: 10 }),
    l: mv(TEEP, { name: 'Front Kick' }),
    downK: null,
    downL: null,
    clinchJ: mv(CLINCH_PUNCH, { damage: 2, daze: 3 }),
    clinchK: mv(CLINCH_UPPERCUT, { damage: 5, daze: 8 }),
    clinchL: mv(KNEE, { damage: 4, daze: 3 }),
  },
  grappling: {
    shoot: td({ id: 'singleLeg', name: 'Single Leg', kind: 'shoot', startup: 18, range: 92, lunge: 52,
      result: { position: 'halfGuard', attackerTop: true } }),
    clinchTakedown: td({ id: 'trip', name: 'Fußfeger', startup: 16, range: 70, lunge: 0,
      result: { position: 'halfGuard', attackerTop: true }, anim: 'trip' }),
    canPullGuard: true,
  },
  submissions: ['armbar', 'triangle', 'kimura', 'rnc'],
  stance: 'bjj',
  outfit: {
    top: 'rashguard', topColor: '#e8eef0', accent: '#00a5b8', bottom: 'shorts', bottomColor: '#1f2a30',
    skin: '#e2b28c', hair: '#5a3a1e',
  },
  altColors: { topColor: '#6a1b9a', bottomColor: '#121212', accent: '#e1bee7' },
  ai: { preferredRange: 72, aggression: 0.3, grappleBias: 0.55, groundStrikeBias: 0.25, subBias: 0.5, standUpBias: 0.05 },
};

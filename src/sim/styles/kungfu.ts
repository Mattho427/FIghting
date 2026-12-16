import type { StyleDef } from '../types';
import { CLINCH_PUNCH, CLINCH_UPPERCUT, CROSS, ELBOW, JAB, KNEE, LOW_KICK, TEEP, mv, td } from './common';

export const kungfu: StyleDef = {
  id: 'kungfu',
  name: 'Kung Fu',
  description: 'Sanda: Kettenschläge, Seittritt und Würfe, wenn der Gegner tritt. Am Boden schwach.',
  stats: {
    power: 58, speed: 84, footwork: 84, headMovement: 66, clinch: 52, takedown: 30, tdDefense: 58,
    throws: 52, groundOffense: 24, groundDefense: 30, submissions: 8, cardio: 82,
  },
  moves: {
    j: mv(JAB, { id: 'chainPunch', name: 'Kettenschlag', startup: 4, recovery: 11, damage: 2, daze: 3, stamina: 2 }),
    k: mv(CROSS, { id: 'palmStrike', name: 'Handflächenstoß', damage: 9, daze: 14, push: 30 }),
    l: mv(TEEP, { id: 'sideKick', name: 'Seittritt', damage: 10, daze: 8, push: 50, reach: 122 }),
    downK: mv(ELBOW, { damage: 9 }),
    downL: mv(LOW_KICK, { id: 'sweep', name: 'Feger', anim: 'footSweep', damage: 5, daze: 2, hitstun: 26 }),
    clinchJ: mv(CLINCH_PUNCH, { damage: 3 }),
    clinchK: mv(CLINCH_UPPERCUT, { damage: 6, daze: 10 }),
    clinchL: mv(KNEE, { damage: 6 }),
  },
  grappling: {
    shoot: td({ id: 'catchLeg', name: 'Bein fangen', kind: 'shoot', startup: 20, range: 88, lunge: 44,
      result: { position: 'halfGuard', attackerTop: true } }),
    clinchTakedown: td({ id: 'sandaThrow', name: 'Sanda-Wurf', kind: 'throw', startup: 16, range: 70, lunge: 0, damage: 9,
      result: { position: 'sideControl', attackerTop: true }, anim: 'hipThrow' }),
    canPullGuard: false,
  },
  submissions: [],
  stance: 'kungfu',
  outfit: {
    top: 'tee', topColor: '#212121', accent: '#d4a017', bottom: 'longPants', bottomColor: '#212121', belt: true,
    skin: '#e8b996', hair: '#0e0e0e',
  },
  altColors: { topColor: '#b71c1c', bottomColor: '#111111', accent: '#ffd54f' },
  ai: { preferredRange: 96, aggression: 0.6, grappleBias: 0.12, groundStrikeBias: 0.7, subBias: 0.03, standUpBias: 0.85 },
};

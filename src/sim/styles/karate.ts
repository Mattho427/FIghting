import type { StyleDef } from '../types';
import { CLINCH_PUNCH, CLINCH_UPPERCUT, CROSS, JAB, KNEE, ROUNDHOUSE, TEEP, mv, td } from './common';

export const karate: StyleDef = {
  id: 'karate',
  name: 'Karate',
  description: 'Weite Distanz, blitzschnelle Vorstöße und Kicks. Im Clinch und am Boden verloren.',
  stats: {
    power: 74, speed: 88, footwork: 92, headMovement: 72, clinch: 35, takedown: 15, tdDefense: 58,
    throws: 25, groundOffense: 20, groundDefense: 25, submissions: 8, cardio: 80,
  },
  moves: {
    j: mv(JAB, { id: 'kizamiZuki', name: 'Kizami-Zuki', anim: 'lungePunch', startup: 7, reach: 112, lunge: 24, damage: 6 }),
    k: mv(CROSS, { id: 'gyakuZuki', name: 'Gyaku-Zuki', height: 'mid', anim: 'gyakuZuki', startup: 9, reach: 98, damage: 11, daze: 12 }),
    l: mv(ROUNDHOUSE, { id: 'mawashiGeri', name: 'Mawashi-Geri', reach: 126, damage: 14, daze: 26 }),
    downK: null,
    downL: mv(TEEP, { id: 'maeGeri', name: 'Mae-Geri', anim: 'frontKick', damage: 8, daze: 5, push: 40 }),
    clinchJ: mv(CLINCH_PUNCH, { damage: 3 }),
    clinchK: mv(CLINCH_UPPERCUT, { damage: 6, daze: 10 }),
    clinchL: mv(KNEE, { damage: 5 }),
  },
  grappling: {
    shoot: td({ id: 'desperateShoot', name: 'Wilder Takedown', kind: 'shoot', startup: 24, range: 84, lunge: 40,
      result: { position: 'closedGuard', attackerTop: true } }),
    clinchTakedown: td({ id: 'ashiBarai', name: 'Ashi-Barai', startup: 20, range: 70, lunge: 0,
      result: { position: 'closedGuard', attackerTop: true }, anim: 'trip' }),
    canPullGuard: false,
  },
  submissions: [],
  stance: 'karate',
  outfit: {
    top: 'compression', topColor: '#f4f4f0', accent: '#111111', bottom: 'longPants', bottomColor: '#f4f4f0', belt: true,
    skin: '#e6b38f', hair: '#3a2614',
  },
  altColors: { topColor: '#1a237e', bottomColor: '#1a237e', accent: '#e53935' },
  ai: { preferredRange: 110, aggression: 0.5, grappleBias: 0.02, groundStrikeBias: 0.7, subBias: 0.04, standUpBias: 0.9 },
};

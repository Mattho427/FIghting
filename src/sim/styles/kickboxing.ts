import type { StyleDef } from '../types';
import { BODY_HOOK, CLINCH_PUNCH, CLINCH_UPPERCUT, CROSS, JAB, KNEE, LOW_KICK, ROUNDHOUSE, mv, td } from './common';

export const kickboxing: StyleDef = {
  id: 'kickboxing',
  name: 'Kickboxen',
  description: 'Hände und Beine im Wechsel. Gute Distanzkontrolle, am Boden kaum Ahnung.',
  stats: {
    power: 80, speed: 80, footwork: 82, headMovement: 72, clinch: 50, takedown: 15, tdDefense: 62,
    throws: 15, groundOffense: 20, groundDefense: 30, submissions: 8, cardio: 82,
  },
  moves: {
    j: mv(JAB, { startup: 5, damage: 4 }),
    k: mv(CROSS, { damage: 9 }),
    l: mv(ROUNDHOUSE, { damage: 13 }),
    downK: mv(BODY_HOOK, { damage: 8 }),
    downL: mv(LOW_KICK, { damage: 9 }),
    clinchJ: mv(CLINCH_PUNCH, { damage: 3 }),
    clinchK: mv(CLINCH_UPPERCUT, { damage: 7, daze: 12 }),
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
  stance: 'kickboxing',
  outfit: {
    top: 'rashguard', topColor: '#ef6c00', accent: '#ffe0b2', bottom: 'longPants', bottomColor: '#202020',
    wraps: true, skin: '#d9a07a', hair: '#2b1d12',
  },
  altColors: { topColor: '#00838f', bottomColor: '#e8eaed', accent: '#004d40' },
  ai: { preferredRange: 100, aggression: 0.6, grappleBias: 0.03, groundStrikeBias: 0.7, subBias: 0.03, standUpBias: 0.85 },
};

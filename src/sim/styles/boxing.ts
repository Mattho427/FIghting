import type { StyleDef } from '../types';
import { BODY_HOOK, CLINCH_PUNCH, CLINCH_UPPERCUT, CROSS, HOOK, JAB, KNEE, UPPERCUT, mv, td } from './common';

export const boxing: StyleDef = {
  id: 'boxing',
  name: 'Boxen',
  description: 'Schnelle, harte Fäuste und Kopfbewegung. Keine Kicks, am Boden verloren.',
  stats: {
    power: 85, speed: 90, footwork: 90, headMovement: 92, clinch: 35, takedown: 10, tdDefense: 50,
    throws: 10, groundOffense: 15, groundDefense: 28, submissions: 5, cardio: 78,
  },
  moves: {
    j: mv(JAB, { startup: 5, damage: 5 }),
    k: mv(CROSS, { damage: 10 }),
    l: mv(HOOK, { damage: 11, daze: 20 }),
    downK: mv(BODY_HOOK, { damage: 9 }),
    downL: mv(UPPERCUT, { damage: 12, daze: 22 }),
    clinchJ: mv(CLINCH_PUNCH, { damage: 4 }),
    clinchK: mv(CLINCH_UPPERCUT, { damage: 8, daze: 14 }),
    clinchL: mv(KNEE, { damage: 4, daze: 3 }),
  },
  grappling: {
    shoot: td({ id: 'desperateShoot', name: 'Wilder Takedown', kind: 'shoot', startup: 24, range: 84, lunge: 40,
      result: { position: 'closedGuard', attackerTop: true } }),
    clinchTakedown: td({ id: 'shove', name: 'Umreißen', startup: 22, range: 70, lunge: 0,
      result: { position: 'closedGuard', attackerTop: true }, anim: 'bodyLock' }),
    canPullGuard: false,
  },
  submissions: [],
  stance: 'boxing',
  outfit: {
    top: 'compression', topColor: '#b71c1c', accent: '#f5d142', bottom: 'shorts', bottomColor: '#1b1b1b',
    wraps: true, skin: '#c68e63', hair: '#1a120c',
  },
  altColors: { topColor: '#1565c0', bottomColor: '#e0e0e0', accent: '#ffffff' },
  ai: { preferredRange: 88, aggression: 0.65, grappleBias: 0.02, groundStrikeBias: 0.75, subBias: 0.02, standUpBias: 0.9 },
};

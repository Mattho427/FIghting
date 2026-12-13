import type { StyleDef } from '../types';
import { ELBOW, JAB, KNEE, LOW_KICK, ROUNDHOUSE, TEEP, mv, td } from './common';

export const muaythai: StyleDef = {
  id: 'muaythai',
  name: 'Muay Thai',
  description: 'Die Kunst der acht Gliedmaßen. Brutale Kicks, Ellbogen und Knie im Clinch.',
  stats: {
    power: 82, speed: 70, footwork: 70, headMovement: 55, clinch: 92, takedown: 20, tdDefense: 62,
    throws: 40, groundOffense: 20, groundDefense: 30, submissions: 5, cardio: 86,
  },
  moves: {
    j: mv(JAB, { damage: 4 }),
    k: mv(ELBOW, { name: 'Ellbogen', reach: 76, lunge: 14, damage: 11, daze: 18 }),
    l: mv(ROUNDHOUSE, { damage: 14, daze: 22 }),
    downK: mv(TEEP, { damage: 5 }),
    downL: mv(LOW_KICK, { damage: 10, daze: 3 }),
    clinchJ: mv(ELBOW, { id: 'clinchElbow', name: 'Ellbogen', damage: 8, daze: 14 }),
    clinchK: mv(KNEE, { id: 'bodyKnee', name: 'Knie zum Körper', damage: 9, daze: 6 }),
    clinchL: mv(KNEE, { id: 'headKnee', name: 'Knie zum Kopf', height: 'high', startup: 14, damage: 12, daze: 16 }),
  },
  grappling: {
    shoot: td({ id: 'desperateShoot', name: 'Wilder Takedown', kind: 'shoot', startup: 24, range: 84, lunge: 40,
      result: { position: 'closedGuard', attackerTop: true } }),
    clinchTakedown: td({ id: 'clinchSweep', name: 'Clinch-Sweep', startup: 16, range: 70, lunge: 0, damage: 4,
      result: { position: 'halfGuard', attackerTop: true }, anim: 'trip' }),
    canPullGuard: false,
  },
  submissions: [],
  stance: 'muaythai',
  outfit: {
    top: 'tee', topColor: '#d81b60', accent: '#ffd600', bottom: 'shorts', bottomColor: '#0d47a1', armbands: true,
    wraps: true, skin: '#b97a50', hair: '#120c08',
  },
  altColors: { topColor: '#2e7d32', bottomColor: '#b71c1c', accent: '#ffffff' },
  ai: { preferredRange: 92, aggression: 0.6, grappleBias: 0.15, groundStrikeBias: 0.75, subBias: 0.03, standUpBias: 0.85 },
};

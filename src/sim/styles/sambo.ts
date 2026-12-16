import type { StyleDef } from '../types';
import { CLINCH_PUNCH, CLINCH_UPPERCUT, CROSS, JAB, KNEE, LOW_KICK, mv, td } from './common';

export const sambo: StyleDef = {
  id: 'sambo',
  name: 'Sambo',
  description: 'Würfe aus jedem Winkel, oben landen und festhalten. Im Stand nur solide.',
  stats: {
    power: 72, speed: 64, footwork: 64, headMovement: 52, clinch: 70, takedown: 66, tdDefense: 76,
    throws: 85, groundOffense: 64, groundDefense: 68, submissions: 60, cardio: 86,
  },
  moves: {
    j: mv(JAB, { damage: 4 }),
    k: mv(CROSS, { damage: 9, daze: 12 }),
    l: mv(LOW_KICK, { damage: 8 }),
    downK: null,
    downL: null,
    clinchJ: mv(CLINCH_PUNCH, { damage: 3 }),
    clinchK: mv(CLINCH_UPPERCUT, { damage: 6, daze: 10 }),
    clinchL: mv(KNEE, { damage: 6 }),
  },
  grappling: {
    shoot: td({ id: 'singleLegSambo', name: 'Single Leg', kind: 'shoot', startup: 18, range: 92, lunge: 52, damage: 4,
      result: { position: 'sideControl', attackerTop: true } }),
    clinchTakedown: td({ id: 'samboThrow', name: 'Sambo-Wurf', kind: 'throw', startup: 15, range: 70, lunge: 0, damage: 11,
      stamina: 12, result: { position: 'mount', attackerTop: true }, anim: 'hipThrow' }),
    canPullGuard: false,
  },
  submissions: ['armbar', 'kimura'],
  stance: 'sambo',
  outfit: {
    top: 'rashguard', topColor: '#c62828', accent: '#ffffff', bottom: 'shorts', bottomColor: '#c62828', belt: true,
    skin: '#f0c19c', hair: '#5a3a20',
  },
  altColors: { topColor: '#1565c0', bottomColor: '#1565c0', accent: '#ffffff' },
  ai: { preferredRange: 76, aggression: 0.4, grappleBias: 0.6, groundStrikeBias: 0.6, subBias: 0.35, standUpBias: 0.15 },
};

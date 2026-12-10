import type { StyleDef } from '../types';
import { CLINCH_PUNCH, CLINCH_UPPERCUT, JAB, KNEE, LOW_KICK, OVERHAND, mv, td } from './common';

export const judo: StyleDef = {
  id: 'judo',
  name: 'Judo',
  description: 'Greift zu und wirft. Hüftwurf aus dem Clinch landet direkt in Side Control.',
  stats: {
    power: 66, speed: 70, footwork: 72, headMovement: 50, clinch: 90, takedown: 62, tdDefense: 85,
    throws: 96, groundOffense: 72, groundDefense: 75, submissions: 68, cardio: 84,
  },
  moves: {
    j: mv(JAB, { damage: 3, daze: 4 }),
    k: mv(OVERHAND, { damage: 7, daze: 10 }),
    l: mv(LOW_KICK, { id: 'deAshiBarai', name: 'Fußfeger', anim: 'footSweep', reach: 100, damage: 4, daze: 2,
      hitstun: 28 }),
    downK: null,
    downL: null,
    clinchJ: mv(CLINCH_PUNCH, { damage: 2, daze: 3 }),
    clinchK: mv(CLINCH_UPPERCUT, { damage: 5, daze: 8 }),
    clinchL: mv(KNEE, { damage: 4, daze: 3 }),
  },
  grappling: {
    shoot: td({ id: 'singleLeg', name: 'Single Leg', kind: 'shoot', startup: 20, range: 90, lunge: 50,
      result: { position: 'halfGuard', attackerTop: true } }),
    clinchTakedown: td({ id: 'hipThrow', name: 'Hüftwurf', kind: 'throw', startup: 14, range: 70, lunge: 0, damage: 12,
      stamina: 12, result: { position: 'sideControl', attackerTop: true }, anim: 'hipThrow' }),
    canPullGuard: false,
  },
  submissions: ['armbar', 'kimura', 'rnc'],
  stance: 'judo',
  outfit: {
    top: 'rashguard', topColor: '#1976d2', accent: '#ffffff', bottom: 'spats', bottomColor: '#101418',
    skin: '#e8b996', hair: '#1c1c1c',
  },
  altColors: { topColor: '#fafafa', bottomColor: '#0d47a1', accent: '#0d47a1' },
  ai: { preferredRange: 70, aggression: 0.3, grappleBias: 0.65, groundStrikeBias: 0.45, subBias: 0.45, standUpBias: 0.25 },
};

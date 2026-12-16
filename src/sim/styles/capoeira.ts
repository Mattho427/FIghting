import type { StyleDef } from '../types';
import { CLINCH_PUNCH, CLINCH_UPPERCUT, JAB, KNEE, LOW_KICK, ROUNDHOUSE, TEEP, mv, td } from './common';

export const capoeira: StyleDef = {
  id: 'capoeira',
  name: 'Capoeira',
  description: 'Die Ginga wiegt hin und her. Weite Drehtritte aus dem Nichts, aber schwache Hände.',
  stats: {
    power: 74, speed: 84, footwork: 95, headMovement: 88, clinch: 30, takedown: 30, tdDefense: 62,
    throws: 35, groundOffense: 28, groundDefense: 35, submissions: 8, cardio: 88,
  },
  moves: {
    j: mv(JAB, { id: 'galopante', name: 'Galopante', damage: 3, daze: 6, reach: 90 }),
    k: mv(ROUNDHOUSE, { id: 'martelo', name: 'Martelo', startup: 14, damage: 12, daze: 19 }),
    l: mv(ROUNDHOUSE, { id: 'meiaLua', name: 'Meia-Lua de Compasso', anim: 'spinKick', spin: true, startup: 19, recovery: 26,
      reach: 132, damage: 15, daze: 30, stamina: 13, lunge: 10 }),
    downK: mv(LOW_KICK, { id: 'rasteira', name: 'Rasteira', anim: 'footSweep', reach: 104, damage: 4, daze: 2, hitstun: 30 }),
    downL: mv(TEEP, { id: 'bencao', name: 'Bênção', anim: 'frontKick', damage: 7, push: 55 }),
    clinchJ: mv(CLINCH_PUNCH, { damage: 2 }),
    clinchK: mv(CLINCH_UPPERCUT, { name: 'Cabeçada', damage: 6, daze: 12 }),
    clinchL: mv(KNEE, { damage: 4 }),
  },
  grappling: {
    shoot: td({ id: 'vingativa', name: 'Vingativa', kind: 'shoot', startup: 20, range: 86, lunge: 42,
      result: { position: 'sideControl', attackerTop: true } }),
    clinchTakedown: td({ id: 'tesoura', name: 'Tesoura', startup: 18, range: 70, lunge: 0, damage: 5,
      result: { position: 'closedGuard', attackerTop: true }, anim: 'trip' }),
    canPullGuard: false,
  },
  submissions: [],
  stance: 'capoeira',
  outfit: {
    top: 'tee', topColor: '#fafafa', accent: '#fbc02d', bottom: 'longPants', bottomColor: '#f5f5f5', belt: true,
    skin: '#8d5a3a', hair: '#120c08',
  },
  altColors: { topColor: '#2e7d32', bottomColor: '#fdd835', accent: '#1b5e20' },
  ai: { preferredRange: 118, aggression: 0.5, grappleBias: 0.04, groundStrikeBias: 0.6, subBias: 0.03, standUpBias: 0.9 },
};

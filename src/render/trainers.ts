import type { GymStyleId, Outfit } from '../sim/types';
import type { FigureLook } from './figure';

function look(outfit: Outfit, accessories: FigureLook['accessories']): FigureLook {
  return { outfit, colors: { topColor: outfit.topColor, bottomColor: outfit.bottomColor, accent: outfit.accent }, accessories };
}

/** Aussehen der sieben Trainer (Namen und Sätze stehen bei den Gyms). Nur Trainer halten Pratzen. */
export const TRAINER_LOOKS: Record<GymStyleId, FigureLook> = {
  // Onkel Kalle: alter Boxer, Schiebermütze, Handtuch über der Schulter
  boxing: look(
    { top: 'tee', topColor: '#6e6e6e', accent: '#b71c1c', bottom: 'longPants', bottomColor: '#2f2f36', skin: '#e8b894', hair: '#5a4632' },
    ['flatCap', 'greyHair', 'towel', 'pads'],
  ),
  // Mira: Ex-Kickbox-Meisterin, Stirnband, Zopf
  kickboxing: look(
    { top: 'compression', topColor: '#1c1c1c', accent: '#ff4081', bottom: 'shorts', bottomColor: '#e91e63', skin: '#c68e63', hair: '#4a1d12' },
    ['headband', 'ponytail', 'pads'],
  ),
  // Kru Somchai: ruhig, streng, Thai-Pads
  muaythai: look(
    { top: 'tee', topColor: '#fbc02d', accent: '#1565c0', bottom: 'shorts', bottomColor: '#c62828', skin: '#b07a4f', hair: '#2a2a2a' },
    ['bald', 'thaiPads'],
  ),
  // Coach Brandt: Trainingsanzug, Trillerpfeife
  wrestling: look(
    { top: 'rashguard', topColor: '#1a237e', accent: '#ffffff', bottom: 'longPants', bottomColor: '#1a237e', skin: '#f0c8a8', hair: '#6d4c2f' },
    ['whistle'],
  ),
  // Sensei Mori: älter, wenige Worte, No-Gi in dunklen Farben
  judo: look(
    { top: 'rashguard', topColor: '#263238', accent: '#90a4ae', bottom: 'longPants', bottomColor: '#1f1f1f', skin: '#e9c39b', hair: '#444444' },
    ['greyHair', 'beard'],
  ),
  // Rafa: entspannt, erklärt gern
  bjj: look(
    { top: 'tee', topColor: '#2e7d32', accent: '#ffeb3b', bottom: 'shorts', bottomColor: '#424242', skin: '#a86b45', hair: '#161616' },
    ['beard'],
  ),
  // Sensei Ito: präzise, korrigiert jede Kleinigkeit
  karate: look(
    { top: 'compression', topColor: '#f4f4f4', accent: '#1b1b1b', bottom: 'longPants', bottomColor: '#f4f4f4', skin: '#eac4a0', hair: '#111111', belt: true },
    ['glasses'],
  ),
};

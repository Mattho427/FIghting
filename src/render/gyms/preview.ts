import { STYLES } from '../../sim/styles';
import type { GymStyleId } from '../../sim/types';
import { drawArena } from '../arena';
import { drawFigure } from '../figure';
import { drawFitnessHall } from '../fitnessScene';
import { drawHomeScene } from '../homeScene';
import { POSES, STANCES } from '../poses';
import { solvePose } from '../skeleton';
import { TRAINER_LOOKS } from '../trainers';
import { FLOOR_Y, VIEW_H, VIEW_W } from './common';
import { drawGymScene } from './index';

/**
 * Entwicklungsansicht einer Kulisse (?gym=<id>, optional &t=<tick> zum Anhalten):
 * Kulisse, davor Spieler und Trainer in voller Größe, damit man die Lesbarkeit prüfen kann.
 */
export function runGymPreview(canvas: HTMLCanvasElement, gym: GymStyleId, freeze: number | null): void {
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  canvas.style.width = `${VIEW_W}px`;
  canvas.style.height = `${VIEW_H}px`;
  const ctx = canvas.getContext('2d')!;
  const s = STYLES[gym];
  const player = { outfit: s.outfit, colors: { topColor: s.outfit.topColor, bottomColor: s.outfit.bottomColor, accent: s.outfit.accent } };
  const trainerPose = TRAINER_LOOKS[gym].accessories?.some((a) => a === 'pads' || a === 'thaiPads') ? POSES.block : STANCES[s.stance];
  let t = freeze ?? 0;
  const frame = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawGymScene(ctx, gym, t);
    drawFigure(ctx, solvePose(STANCES[s.stance], 520, FLOOR_Y, 1), player);
    drawFigure(ctx, solvePose(trainerPose, 760, FLOOR_Y, -1), TRAINER_LOOKS[gym]);
    if (freeze === null) {
      t++;
      requestAnimationFrame(frame);
    }
  };
  frame();
}

/** Entwicklungsansicht der übrigen Kulissen (?scene=arena|home|morning|fitness), angehalten bei Tick 500. */
export function runScenePreview(canvas: HTMLCanvasElement, scene: string): void {
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  canvas.style.width = `${VIEW_W}px`;
  canvas.style.height = `${VIEW_H}px`;
  const ctx = canvas.getContext('2d')!;
  if (scene === 'home' || scene === 'morning') drawHomeScene(ctx, 500, scene === 'morning');
  else if (scene === 'fitness') drawFitnessHall(ctx);
  else drawArena(ctx, 500, 0.3, 1);
}

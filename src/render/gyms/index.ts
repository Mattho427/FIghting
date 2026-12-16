import type { GymStyleId } from '../../sim/types';
import { drawBjjGym } from './bjj';
import { drawBoxingGym } from './boxing';
import { drawJudoGym } from './judo';
import { drawKarateGym } from './karate';
import { drawKickboxingGym } from './kickboxing';
import { drawMuayThaiGym } from './muaythai';
import { drawWrestlingGym } from './wrestling';

const SCENES: Record<GymStyleId, (ctx: CanvasRenderingContext2D, t: number) => void> = {
  boxing: drawBoxingGym,
  kickboxing: drawKickboxingGym,
  muaythai: drawMuayThaiGym,
  wrestling: drawWrestlingGym,
  judo: drawJudoGym,
  bjj: drawBjjGym,
  karate: drawKarateGym,
};

/** Kulisse eines Gyms: füllt 1280×720, Boden bei 640, mit eigener Bewegung im Hintergrund. */
export function drawGymScene(ctx: CanvasRenderingContext2D, gym: GymStyleId, t: number): void {
  ctx.save();
  SCENES[gym](ctx, t);
  ctx.restore();
}

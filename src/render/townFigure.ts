import type { Appearance } from '../progress/types';
import type { Facing } from '../town/walk';
import type { Accessory } from './accessories';
import { shade } from './color';
import { disc, ellipse } from './gyms/common';

/** Farben und Zubehör einer Figur in der Stadt (von schräg oben). */
export interface TownLook {
  skin: string;
  hair: string;
  top: string;
  bottom: string;
  accent: string;
  accessories: Accessory[];
  /** Muskeln 0–100: breitere Schultern und Arme. */
  muscle?: number;
}

export function townLook(a: Appearance, accessories: Accessory[] = [], muscle = 0): TownLook {
  return { skin: a.skin, hair: a.hair, top: a.topColor, bottom: a.bottomColor, accent: a.accent, accessories, muscle };
}

function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

/**
 * Figur in der Stadt, (x, y) = Punkt zwischen den Füßen. Etwa 46 px hoch.
 * phase treibt Arme und Beine (beim Laufen), t das Atmen im Stand.
 */
export function drawTownFigure(ctx: CanvasRenderingContext2D, look: TownLook, x: number, y: number, dir: Facing, phase: number, t: number): void {
  const has = (a: Accessory) => look.accessories.includes(a);
  const swing = Math.sin(phase);
  const bob = Math.abs(Math.sin(phase)) * 1.6 + Math.sin(t / 32) * 0.7;
  const side = dir === 'left' || dir === 'right';
  const face = dir === 'right' ? 1 : dir === 'left' ? -1 : 0;
  const hair = has('greyHair') ? '#c9c9c9' : look.hair;
  const skinDark = shade(look.skin, 0.82);
  const line = 'rgba(0,0,0,0.45)';

  // Schatten: weicher Rand, dunkler Kern
  ellipse(ctx, x, y, 14, 5, 'rgba(0,0,0,0.22)');
  ellipse(ctx, x, y, 9, 3.2, 'rgba(0,0,0,0.3)');

  // Beine mit Schuhen
  const legC = shade(look.bottom, 0.95);
  const shoe = (sx: number, sy: number, back: boolean) => {
    ellipse(ctx, sx, sy, side ? 4.2 : 3.2, 2.4, back ? '#121212' : '#1e1e1e');
    ellipse(ctx, sx + face * 0.8, sy - 0.8, side ? 2.4 : 1.8, 0.9, 'rgba(255,255,255,0.18)');
  };
  if (side) {
    const s = swing * 5;
    rrect(ctx, x - 3 + s, y - 16, 6, 16, 2, shade(legC, 0.8));
    shoe(x + s + face * 2, y - 1, true);
    rrect(ctx, x - 3 - s, y - 16, 6, 16, 2, legC);
    rrect(ctx, x - 3 - s, y - 16, 2, 14, 1, 'rgba(255,255,255,0.12)');
    shoe(x - s + face * 2, y - 1, false);
  } else {
    const l = swing * 3;
    rrect(ctx, x - 8, y - 16 - Math.max(0, l), 7, 16 + Math.max(0, l) - Math.max(0, -l), 2, legC);
    rrect(ctx, x + 1, y - 16 - Math.max(0, -l), 7, 16 + Math.max(0, -l) - Math.max(0, l), 2, shade(legC, 0.88));
    shoe(x - 4.5, y - 1 - Math.max(0, -l), false);
    shoe(x + 4.5, y - 1 - Math.max(0, l), false);
  }

  const by = y - 14 - bob;
  // Arme hinter dem Körper (seitlich: hinterer Arm)
  const armSwing = swing * (side ? 6 : 3);
  const k = 1 + 0.35 * Math.max(0, Math.min(100, look.muscle ?? 0)) / 100;
  const half = (side ? 7 : 10) * k;
  const arm = (side ? 6 : 5) * k;
  const limb = (ax: number, ay: number, dark: boolean) => {
    rrect(ctx, ax, ay, arm, 15, 3, dark ? shade(look.skin, 0.75) : look.skin);
    rrect(ctx, ax - 0.5, ay - 1, arm + 1, 6, 3, dark ? shade(look.top, 0.75) : look.top);
    disc(ctx, ax + arm / 2, ay + 15, arm * 0.48, dark ? shade(look.skin, 0.7) : skinDark);
  };
  if (side) limb(x - arm / 2 - armSwing * 0.8, by - 18, true);
  // Oberkörper: Licht von links oben, Kante, Ausschnitt
  rrect(ctx, x - half, by - 20, half * 2, 20, 5, look.top);
  rrect(ctx, x - half + 1, by - 19, half * 0.7, 17, 4, 'rgba(255,255,255,0.12)');
  rrect(ctx, x + half * 0.35, by - 19, half * 0.62, 18, 4, 'rgba(0,0,0,0.2)');
  ctx.strokeStyle = line;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x - half, by - 20, half * 2, 20, 5);
  ctx.stroke();
  ctx.fillStyle = look.accent;
  ctx.fillRect(x - half, by - 3, half * 2, 3);
  if (dir !== 'up') ellipse(ctx, x + face * 2, by - 19, side ? 2.5 : 3.5, 2, skinDark);
  // Arme
  if (side) {
    limb(x - arm / 2 + armSwing, by - 18, false);
  } else {
    limb(x - half - arm + 1, by - 18 + armSwing, false);
    limb(x + half - 1, by - 18 - armSwing, true);
  }

  // Kopf
  const hx = x + face * 1.5, hy = by - 28;
  const ponytailBehind = has('ponytail') && dir !== 'up';
  if (ponytailBehind) disc(ctx, hx - face * 8, hy + 1, 4, hair);
  disc(ctx, hx, hy + 6.5, 3, skinDark);
  disc(ctx, hx, hy, 8.5, look.skin);
  disc(ctx, hx + 2.5, hy + 2, 5.5, 'rgba(0,0,0,0.08)');
  ctx.strokeStyle = line;
  ctx.beginPath();
  ctx.arc(hx, hy, 8.5, 0, Math.PI * 2);
  ctx.stroke();
  if (side) disc(ctx, hx - face * 2.5, hy + 0.5, 1.8, skinDark);
  if (!has('bald')) {
    ctx.fillStyle = hair;
    ctx.beginPath();
    if (dir === 'up') ctx.arc(hx, hy, 8.7, 0, Math.PI * 2);
    else if (side) {
      // Oberkopf und Hinterkopf
      ctx.arc(hx, hy - 1.5, 8.4, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(hx - face * 1, hy, 8.4, face > 0 ? Math.PI / 2 : -Math.PI / 2, face > 0 ? Math.PI * 1.5 : Math.PI / 2);
    }
    else ctx.arc(hx, hy - 1.5, 8.4, Math.PI, Math.PI * 2);
    ctx.fill();
    // Glanz im Haar
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(hx - 1, hy - 2, 5.5, Math.PI * 1.15, Math.PI * 1.55);
    ctx.stroke();
  } else {
    disc(ctx, hx - 2, hy - 4, 2.2, 'rgba(255,255,255,0.25)');
  }
  if (has('headband')) {
    ctx.fillStyle = look.accent;
    ctx.fillRect(hx - 8.5, hy - 4, 17, 3);
  }
  if (dir !== 'up') {
    if (has('beard')) {
      ctx.fillStyle = hair;
      ctx.beginPath();
      ctx.arc(hx + face * 2, hy + 3, 6, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.fill();
    }
    // Augen, Nase, Mund
    if (side) {
      disc(ctx, hx + face * 5, hy, 1.3, '#141414');
      disc(ctx, hx + face * 8.4, hy + 2, 1.2, skinDark);
    } else {
      disc(ctx, hx - 3, hy, 1.3, '#141414');
      disc(ctx, hx + 3, hy, 1.3, '#141414');
      ctx.fillStyle = shade(look.skin, 0.6);
      ctx.fillRect(hx - 1.5, hy + 4.5, 3, 0.9);
    }
  } else {
    ctx.fillStyle = skinDark;
    ctx.fillRect(hx - 1, hy + 6, 2, 2);
  }
  if (has('ponytail') && dir === 'up') {
    disc(ctx, hx, hy + 6, 4, shade(hair, 0.9));
    ctx.fillStyle = hair;
    ctx.fillRect(hx - 2, hy + 6, 4, 10);
  }
}

import { STYLES } from '../../sim/styles';
import { STANCES, STRIKES } from '../poses';
import {
  VIEW_H, VIEW_W, WALL_BOTTOM, box, bricks, concrete, contactShadow, cyc, disc, ellipse, extra, figure, floorLayer, glow, label,
  lightPool, line, mat, osc, poly, seeded, shadow, sinceImpact, speckle, strikePose, texturedMat, vgrad, vignette, wallLayer, wobble,
} from './common';

const KICKER = extra({ ...STYLES.kickboxing.outfit, topColor: '#37474f', accent: '#ff4081' }, 0.6);
const SHADOW_BOXER = extra({ ...STYLES.kickboxing.outfit, topColor: '#ad1457', bottomColor: '#1a1a1a', hair: '#e0e0e0' }, 0.55);
const SPARKS = (() => {
  const r = seeded(31);
  return Array.from({ length: 10 }, () => ({ dx: r() * 30 - 15, v: 0.5 + r(), p: r() }));
})();

/** Neon flackert ab und zu kurz aus (fest, damit es bei gleichem t gleich aussieht). */
function neonOn(t: number, seed: number): number {
  if (cyc(t, 611, seed * 97) > 0.93 && cyc(t, 9) < 0.5) return 0.15;
  return 0.85 + 0.15 * osc(t, 23, seed);
}

function tube(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, rgb: string, on: number): void {
  ctx.save();
  ctx.shadowColor = `rgba(${rgb}, ${on})`;
  ctx.shadowBlur = 18 * on;
  line(ctx, x0, y0, x1, y1, 5, `rgba(${rgb}, ${0.35 + 0.65 * on})`);
  ctx.restore();
  line(ctx, x0, y0, x1, y1, 2, `rgba(255,255,255,${0.6 * on})`);
}

function standingBag(ctx: CanvasRenderingContext2D, x: number, lean: number): void {
  ellipse(ctx, x, 556, 44, 9, '#111');
  ellipse(ctx, x, 550, 42, 12, '#263238');
  ctx.save();
  ctx.translate(x, 548);
  ctx.rotate(lean);
  ctx.fillStyle = '#141414';
  ctx.beginPath();
  ctx.roundRect(-26, -170, 52, 168, 20);
  ctx.fill();
  ctx.fillStyle = '#c2185b';
  ctx.beginPath();
  ctx.roundRect(-23, -167, 46, 160, 18);
  ctx.fill();
  box(ctx, -23, -120, 46, 8, '#1a1a1a');
  box(ctx, -23, -60, 46, 8, '#1a1a1a');
  box(ctx, -15, -158, 5, 140, 'rgba(255,255,255,0.12)');
  ctx.restore();
}

/** Wand, Fenster und Graffiti der Werkhalle – ändert sich nie. */
function kickboxingWall(ctx: CanvasRenderingContext2D): void {
  // Ziegel-/Betonwand in kaltem Licht
  // oben Betonplatten, unten Ziegel; kaltes Licht
  concrete(ctx, 0, 0, VIEW_W, 300, { seed: 51, base: '#1d232b' });
  for (let x = 0; x < VIEW_W; x += 160) {
    box(ctx, x, 0, 2, 300, 'rgba(0,0,0,0.4)');
    for (const y of [40, 260]) disc(ctx, x + 20, y, 2.5, 'rgba(0,0,0,0.5)');
  }
  bricks(ctx, 0, 300, VIEW_W, WALL_BOTTOM - 300, { seed: 52, base: '#2a2f38', mortar: '#12161b', bw: 52, bh: 22, vary: 0.14 });
  vgrad(ctx, 0, 0, VIEW_W, WALL_BOTTOM, [[0, 'rgba(5,7,10,0.8)'], [0.55, 'rgba(14,18,24,0.35)'], [1, 'rgba(10,12,16,0.55)']]);
  box(ctx, 0, 296, VIEW_W, 6, '#2b323b');

  // Hohe Fabrikfenster, nachts, mit Gitter
  for (const wx of [60, 1060]) {
    box(ctx, wx, 150, 160, 180, '#0a1a2c');
    vgrad(ctx, wx, 150, 160, 180, [[0, 'rgba(60,110,170,0.35)'], [1, 'rgba(10,20,40,0)']]);
    // Stadt draußen: Dächer und ein paar Fenster
    const r = seeded(wx);
    for (let k = 0; k < 5; k++) {
      const h = 30 + r() * 60;
      box(ctx, wx + k * 34, 330 - h, 30, h, '#0d1622');
      if (r() < 0.7) box(ctx, wx + k * 34 + 8, 330 - h + 10, 5, 6, 'rgba(255,214,140,0.5)');
    }
    // schmutzige Scheiben
    speckle(ctx, wx, 150, 160, 180, wx + 1, 60, 0.08);
    poly(ctx, [[wx + 10, 150], [wx + 60, 150], [wx + 10, 230]], 'rgba(255,255,255,0.05)');
    for (let i = 1; i < 4; i++) box(ctx, wx + i * 40, 150, 3, 180, '#2a3038');
    for (let i = 1; i < 4; i++) box(ctx, wx, 150 + i * 45, 160, 3, '#2a3038');
    ctx.strokeStyle = '#3a414b';
    ctx.lineWidth = 6;
    ctx.strokeRect(wx, 150, 160, 180);
  }

  // Graffiti-Wand links
  ctx.save();
  ctx.globalAlpha = 0.8;
  label(ctx, 'KICK', 1140, 450, 64, '#00e5ff', { rotate: -0.08, font: 'Impact, "Arial Black", sans-serif' });
  label(ctx, 'HARD', 1180, 512, 50, '#ffea00', { rotate: -0.05, font: 'Impact, "Arial Black", sans-serif' });
  ctx.restore();
  for (const [x, y, len, c] of [[1098, 466, 26, '#00e5ff'], [1124, 464, 40, '#00e5ff'], [1158, 460, 18, '#00e5ff'], [1166, 516, 26, '#ffea00'], [1196, 514, 16, '#ffea00']] as const) {
    line(ctx, x, y, x, y + len, 3, c);
  }
  poly(ctx, [[1062, 370], [1102, 350], [1122, 390], [1082, 410]], 'rgba(255,64,129,0.55)');
  label(ctx, '★', 1250, 410, 40, '#ff4081', { alpha: 0.7 });
}

/** Fight Factory: alte Werkhalle mit Stahlträgern, Neon, Graffiti, Spiegelwand und Kettenzug. */
export function drawKickboxingGym(ctx: CanvasRenderingContext2D, t: number): void {
  wallLayer(ctx, 'gym-kickboxing-wall', kickboxingWall);

  // Spiegelwand rechts mit Schattenboxer und Spiegelbild
  const mx = 760;
  const mw = 260;
  box(ctx, mx - 6, 300, mw + 12, 262, '#2b2f36');
  vgrad(ctx, mx, 306, mw, 250, [[0, '#55606d'], [1, '#2c333c']]);
  ctx.save();
  ctx.beginPath();
  ctx.rect(mx, 306, mw, 250);
  ctx.clip();
  for (let i = 0; i < 3; i++) poly(ctx, [[mx + 30 + i * 90, 306], [mx + 70 + i * 90, 306], [mx + 10 + i * 90, 556], [mx - 30 + i * 90, 556]], 'rgba(255,255,255,0.05)');
  const sp = cyc(t, 56);
  const combo = [STRIKES.jab, STRIKES.cross, STRIKES.hook][Math.floor(t / 56) % 3];
  const sbPose = strikePose(STANCES.kickboxing, combo, sp);
  ctx.globalAlpha = 0.5;
  figure(ctx, sbPose, mx + 205, 552, -1, SHADOW_BOXER, 0.66);
  ctx.restore();
  for (let i = 1; i < 3; i++) box(ctx, mx + i * (mw / 3), 306, 3, 250, '#2b2f36');
  shadow(ctx, mx + 70, 556, 30);
  figure(ctx, sbPose, mx + 70, 556, 1, SHADOW_BOXER, 0.74);

  // Stahlträger und Diagonalen
  box(ctx, 0, 70, VIEW_W, 26, '#2f3740');
  box(ctx, 0, 70, VIEW_W, 5, '#4a5560');
  box(ctx, 0, 91, VIEW_W, 5, '#1c2228');
  for (let x = 0; x < VIEW_W; x += 120) {
    line(ctx, x, 96, x + 60, 140, 5, '#28303a', 'butt');
    line(ctx, x + 120, 96, x + 60, 140, 5, '#28303a', 'butt');
    disc(ctx, x + 6, 83, 3, '#5f6b77');
  }
  box(ctx, 0, 138, VIEW_W, 8, '#28303a');

  // Kettenzug: schwingt am Träger
  const sw = osc(t, 230) * 0.07;
  ctx.save();
  ctx.translate(436, 146);
  ctx.rotate(sw);
  box(ctx, -18, 0, 36, 28, '#f9a825');
  box(ctx, -18, 0, 36, 6, '#fbc02d');
  label(ctx, '2t', 0, 22, 14, '#1a1a1a');
  ctx.strokeStyle = '#8d8d8d';
  ctx.lineWidth = 3;
  for (let y = 30; y < 126; y += 9) {
    ctx.beginPath();
    ctx.ellipse(0, y, 3, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 138, 11, -0.2, Math.PI);
  ctx.stroke();
  ctx.restore();

  // Neon-Röhren und Schild
  const on1 = neonOn(t, 1);
  const on2 = neonOn(t, 2);
  tube(ctx, 120, 112, 420, 112, '255, 64, 129', on1);
  tube(ctx, 860, 112, 1160, 112, '0, 229, 255', on2);
  glow(ctx, 270, 160, 220, '255, 64, 129', 0.12 * on1);
  glow(ctx, 1010, 160, 220, '0, 229, 255', 0.1 * on2);
  const signOn = neonOn(t, 3);
  box(ctx, 470, 186, 340, 70, '#0b0b0e');
  ctx.strokeStyle = '#2a2a33';
  ctx.lineWidth = 4;
  ctx.strokeRect(470, 186, 340, 70);
  label(ctx, 'FIGHT FACTORY', 640, 234, 38, `rgba(255, 64, 129, ${0.4 + 0.6 * signOn})`, { glow: `rgba(255,64,129,${signOn})` });

  // Boden: Beton mit schwarzer Matte und rotem Rand
  floorLayer(ctx, 'gym-kickboxing-floor', (c) => {
    concrete(c, 0, WALL_BOTTOM, VIEW_W, VIEW_H - WALL_BOTTOM, { seed: 55, base: '#1f242b' });
    vgrad(c, 0, WALL_BOTTOM, VIEW_W, VIEW_H - WALL_BOTTOM, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.6)']]);
    line(c, 0, WALL_BOTTOM, VIEW_W, WALL_BOTTOM, 3, '#353d47');
    // gelb-schwarze Markierung an der Wand
    for (let x = 0; x < VIEW_W; x += 40) poly(c, [[x, WALL_BOTTOM + 2], [x + 20, WALL_BOTTOM + 2], [x + 12, WALL_BOTTOM + 10], [x - 8, WALL_BOTTOM + 10]], 'rgba(249,168,37,0.35)');
    mat(c, '#c62828', null, 596, 704, 140, 1140);
    texturedMat(c, '#161616', 'rgba(255,255,255,0.06)', 57);
  });
  // Neonlicht spiegelt sich auf Boden und Matte
  lightPool(ctx, 270, 600, 260, 40, '255, 64, 129', 0.12 * on1);
  lightPool(ctx, 1010, 600, 260, 40, '0, 229, 255', 0.1 * on2);
  contactShadow(ctx, 105, 558, 75, 6, 0.45);

  // Kicker am Standsack, Funken vom Schienbein beim Treffer
  const period = 72;
  const kick = STRIKES.roundhouse;
  const since = sinceImpact(t, period, kick);
  const lean = wobble(since, 18, 54, 0.1);
  standingBag(ctx, 370, lean);
  shadow(ctx, 280, 556, 34);
  figure(ctx, strikePose(STANCES.kickboxing, kick, cyc(t, period)), 280, 556, 1, KICKER, 0.74);
  if (since < 14) {
    for (const s of SPARKS) {
      const k = since / 14;
      disc(ctx, 348 + s.dx * k * 2, 452 - s.v * 30 * k + 40 * k * k, 1.6 * (1 - k), `rgba(255,255,255,${0.6 * (1 - k)})`);
    }
  }

  // Bank mit Sporttasche
  box(ctx, 40, 520, 130, 10, '#455a64');
  line(ctx, 52, 530, 52, 556, 5, '#37474f');
  line(ctx, 158, 530, 158, 556, 5, '#37474f');
  ctx.fillStyle = '#212121';
  ctx.beginPath();
  ctx.roundRect(60, 492, 74, 30, 10);
  ctx.fill();
  line(ctx, 76, 494, 118, 494, 3, '#ff4081');
  vignette(ctx, 0.6);
}

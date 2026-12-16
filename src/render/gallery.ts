import { FIGHT_STYLES, STYLES, STYLE_ORDER } from '../sim/styles';
import type { Colors, StyleDef } from '../sim/types';
import { drawArena } from './arena';
import { drawFigure } from './figure';
import { PAIRS, POSES, STANCES, STRIKES } from './poses';
import { solvePose, withAngles, type Pose } from './skeleton';
import { TRAINER_LOOKS } from './trainers';
import { NEUTRAL, type FigureState } from './motion/figureState';

function look(s: StyleDef, alt = false) {
  const colors: Colors = alt ? s.altColors : { topColor: s.outfit.topColor, bottomColor: s.outfit.bottomColor, accent: s.outfit.accent };
  return { outfit: s.outfit, colors };
}

/** Zeigt alle Posen auf einer großen Fläche (Entwicklungsansicht: ?gallery). */
export function runGallery(canvas: HTMLCanvasElement): void {
  canvas.width = 2000;
  canvas.height = 3700;
  canvas.style.width = '2000px';
  canvas.style.height = '3700px';
  document.body.style.overflow = 'auto';
  document.body.style.display = 'block';
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#222';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.scale(2000 / 1280, 1);
  drawArena(ctx, 0);
  ctx.restore();
  ctx.font = '14px sans-serif';
  const label = (t: string, x: number, y: number) => {
    ctx.fillStyle = '#fff';
    ctx.fillText(t, x - 30, y + 22);
  };
  const styles = FIGHT_STYLES.map((id) => STYLES[id]!);
  // Reihe 1: Stances aller Stile
  let x = 90;
  for (const name of Object.keys(STANCES)) {
    const s = styles.find((st) => st.stance === name) ?? styles[0];
    drawFigure(ctx, solvePose(STANCES[name], x, 260, 1), look(s));
    label(name, x, 260);
    x += 140;
  }
  // Reihe 2: Schläge (Treffer-Pose) auf Boxer-Stance
  x = 90;
  const box = styles[0];
  for (const [name, sh] of Object.entries(STRIKES)) {
    const base = STANCES.boxing;
    const pose = sh.hit(base);
    drawFigure(ctx, solvePose(pose, x, 560, 1), look(box));
    label(name, x, 560);
    x += Math.min(115, 1860 / Object.keys(STRIKES).length);
  }
  // Reihe 3: Einzelposen
  x = 90;
  for (const name of ['block', 'duck', 'hit', 'hitHeavy', 'stumble', 'shoot', 'clinchReach', 'clinch', 'bodyLock', 'trip', 'hipThrow', 'down', 'sitUp', 'victory']) {
    drawFigure(ctx, solvePose(POSES[name], x, 860, 1), look(styles[1] ?? box));
    label(name, x, 860);
    x += 135;
  }
  // Reihe 4/5: Paare
  const a = styles[0];
  const b = styles[1] ?? styles[0];
  const pairs = Object.entries(PAIRS);
  pairs.forEach(([name, pair], i) => {
    const px = 150 + (i % 6) * 310;
    const py = 1180 + Math.floor(i / 6) * 330;
    const drawP = (pose: Pose, st: StyleDef, alt: boolean) => drawFigure(ctx, solvePose(pose, px, py, 1), look(st, alt));
    if (name === 'clinch') {
      drawFigure(ctx, solvePose(pair.top, px - 23, py, 1), look(a));
      drawFigure(ctx, solvePose(pair.bottom, px + 23, py, -1), look(b, a === b));
    } else {
      const first = pair.topFirst ? { pose: pair.top, st: a, alt: false } : { pose: pair.bottom, st: b, alt: a === b };
      const second = pair.topFirst ? { pose: pair.bottom, st: b, alt: a === b } : { pose: pair.top, st: a, alt: false };
      const j1 = solvePose(first.pose, px, py, 1);
      drawFigure(ctx, j1, look(first.st, first.alt), pair.split ? 'back' : 'all');
      drawP(second.pose, second.st, second.alt);
      if (pair.split) drawFigure(ctx, j1, look(first.st, first.alt), 'front');
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath();
    ctx.moveTo(px - 120, py);
    ctx.lineTo(px + 120, py);
    ctx.stroke();
    label(name, px, py + 10);
  });
  // Letzte Reihe: die sieben Trainer (Pratzen-Halter in Deckung, sonst Stand)
  x = 140;
  for (const id of STYLE_ORDER) {
    const tl = TRAINER_LOOKS[id];
    const holds = tl.accessories?.some((a) => a === 'pads' || a === 'thaiPads');
    drawFigure(ctx, solvePose(holds ? POSES.block : STANCES[STYLES[id].stance], x, 2200, 1), tl);
    drawFigure(ctx, solvePose(STANCES[STYLES[id].stance], x + 120, 2200, -1), tl);
    label(id, x + 60, 2200);
    x += 265;
  }
  // Ausdrücke (Etappe 14), vierfach vergrößert, nach rechts und nach links
  const st = (e: Partial<FigureState>): FigureState => ({ ...NEUTRAL, tense: { ...NEUTRAL.tense }, kick: [0, 0], ...e });
  const faces: [string, FigureState][] = [
    ['neutral', st({})], ['anstrengung', st({ effort: 1 })], ['schmerz', st({ pain: 1 })],
    ['benommen', st({ daze: 1 })], ['müde', st({ tired: 1 })], ['k.o.', st({ ko: true, daze: 1 })],
  ];
  const faceStyle = STYLES.boxing ?? STYLES[STYLE_ORDER[0]];
  faces.forEach(([name, fst], i) => {
    for (const mirror of [1, -1] as const) {
      const cx = 150 + i * 320 + (mirror === 1 ? 0 : 150);
      ctx.save();
      ctx.translate(cx, 2560);
      ctx.scale(4, 4);
      // Arme unten, damit die Fäuste das Gesicht nicht verdecken
      const j = solvePose(withAngles(STANCES.boxing, { uArmN: 80, fArmN: 85, uArmF: 85, fArmF: 90 }), 0, 0, mirror);
      ctx.translate(-j.head.x, -j.head.y);
      drawFigure(ctx, j, { ...look(faceStyle), state: fst, mouthguard: faceStyle.outfit.accent });
      ctx.restore();
    }
    label(name, 225 + i * 310, 2680);
  });
  // Körper (Etappe 14): Anspannung, Bauch, Beinrötung, Unterarme, Gesicht – Muay Thai, doppelt
  const mt = STYLES.muaythai ?? faceStyle;
  const bodies: [string, Partial<FigureState>, number][] = [
    ['ruhig', {}, 0], ['arm angespannt', { tense: { armN: 1, armF: 0, legN: 0, legF: 0 }, effort: 1 }, 0],
    ['bauch getroffen', { dent: 1, pain: 0.8 }, 0], ['lowkicks', { legFlare: 1, legDent: 1 }, 0.8],
    ['geblockt', { arms: 1 }, 0], ['kopftreffer', { faceFlare: 1, pain: 0.6 }, 0],
  ];
  bodies.forEach(([name, e, legRed], i) => {
    ctx.save();
    ctx.translate(170 + i * 320, 3230);
    ctx.scale(2, 2);
    drawFigure(ctx, solvePose(withAngles(STANCES.muaythai, { uArmF: 85, fArmF: 90 }), 0, 0, 1), { ...look(mt), state: st(e), mouthguard: mt.outfit.accent, legRed });
    ctx.restore();
    label(name, 170 + i * 320, 3250);
  });
  // Kleidung (Etappe 14): Saum, Gürtel, Bandagen – ruhig, vorwärts, rückwärts, Tritt, liegend
  const kb = STYLES.karate ?? faceStyle;
  const cloth: [string, StyleDef, Partial<FigureState>, 1 | -1, Pose][] = [
    ['karate ruhig', kb, {}, 1, STANCES[kb.stance]], ['karate vorwärts', kb, { sway: 1 }, 1, STANCES[kb.stance]],
    ['nach links, vorwärts', kb, { sway: 1 }, -1, STANCES[kb.stance]], ['karate liegend', kb, {}, 1, PAIRS.mount.bottom],
    ['muay thai tritt', mt, { kick: [1, 0], sway: 1 }, 1, STRIKES.roundhouse.hit(STANCES.muaythai)], ['bandagen nass', mt, {}, -1, STANCES.muaythai],
  ];
  cloth.forEach(([name, sd, e, mirror, pose], i) => {
    ctx.save();
    ctx.translate(170 + i * 320, 3620);
    ctx.scale(2, 2);
    drawFigure(ctx, solvePose(pose, 0, 0, mirror), { ...look(sd), state: st(e), mouthguard: sd.outfit.accent, sweat: name === 'bandagen nass' ? 1 : 0 });
    ctx.restore();
    label(name, 170 + i * 320, 3660);
  });
}

import { GYMS } from '../gyms/data';
import { STAT_LABELS } from '../progress/labels';
import { rankName, type SessionResult, type StatKey } from '../progress/training';
import { VIEW_H, VIEW_W, drawShadow } from '../render/arena';
import { drawFigure, type FigureLook } from '../render/figure';
import { text } from '../render/hud';
import { POSES } from '../render/poses';
import { solvePose, withAngles } from '../render/skeleton';
import { TRAINER_LOOKS } from '../render/trainers';
import { STYLES } from '../sim/styles';
import type { GymStyleId, StyleId } from '../sim/types';
import { ACCENT, UI_FONT, footer, panel, speech, wrapText } from './widgets';

/** Gürtelfarben je Rang (BJJ, Judo, Karate). */
export const BELTS: Partial<Record<StyleId, string[]>> = {
  bjj: ['#f5f5f5', '#1e5bc6', '#7b2cbf', '#6d4c41', '#111111'],
  judo: ['#f5f5f5', '#fdd835', '#43a047', '#6d4c41', '#111111'],
  karate: ['#f5f5f5', '#fdd835', '#43a047', '#6d4c41', '#111111'],
};

/** Was oben im Ergebnis steht: Titel, dann Sterne oder eine große Zeile, dann eine Detailzeile. */
export interface ResultSummary {
  title: string;
  stars?: number;
  big?: string;
  detail: string;
}

/** Ergebnis einer Trainingseinheit (Übung oder Sparring) mit Trainer und Sprechblase. phaseT zählt ab Anzeige. */
/** Hinweis, wenn müde trainiert wurde (Ertrag gekürzt). */
export function tiredNote(s: SessionResult & { factor?: number }): string | null {
  return tiredLine(s.factor);
}

/** Dasselbe für einen nackten Ertragsfaktor (Fitnessstudio). */
export function tiredLine(factor: number | undefined): string | null {
  if (factor === undefined || factor >= 1) return null;
  return factor >= 0.5 ? 'Müde trainiert: nur halber Ertrag' : 'Völlig erschöpft: nur ein Viertel des Ertrags';
}

export function drawSessionResult(ctx: CanvasRenderingContext2D, gym: GymStyleId, s: SessionResult, sum: ResultSummary,
  phaseT: number, line: string): void {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const box = { x: 120, y: 90, w: 600, h: 500 };
  const cx = box.x + box.w / 2;
  panel(ctx, box, true, 0.92);
  text(ctx, sum.title, cx, box.y + 44, 40, '#ffffff');
  if (sum.stars !== undefined) {
    for (let i = 0; i < 5; i++) {
      const on = i < sum.stars;
      const pop = on ? Math.min(1, Math.max(0, (phaseT - i * 8) / 10)) : 1;
      text(ctx, '★', cx + (i - 2) * 70, box.y + 120, 66 * (0.6 + 0.4 * pop), on ? '#ffc107' : '#424242');
    }
  } else if (sum.big) {
    text(ctx, sum.big, cx, box.y + 120, 48, '#ffffff');
  }
  text(ctx, sum.detail, cx, box.y + 178, 18, '#e0e0e0', 'center', UI_FONT, false);
  text(ctx, `+${s.xp} EP`, cx, box.y + 224, 34, '#ffeb3b');
  const tired = tiredNote(s);
  if (tired) text(ctx, tired, cx, box.y + 250, 15, '#ffb74d', 'center', UI_FONT, false);
  const gains = Object.entries(s.gains) as [StatKey, number][];
  if (!gains.length) text(ctx, 'Kein Wertezuwachs – du bist an der Decke dieses Rangs.', cx, box.y + 270, 17, '#bdbdbd', 'center', UI_FONT, false);
  gains.forEach(([k, v], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    text(ctx, `${STAT_LABELS[k]} +${v.toFixed(1)}`, box.x + 150 + col * 300, box.y + 270 + row * 30, 21, '#a5d6a7', 'center', UI_FONT, false);
  });
  const learned = s.learned.map((t) => t.name);
  if (learned.length) {
    text(ctx, 'NEU GELERNT', cx, box.y + 390, 22, ACCENT);
    const lines = wrapText(ctx, learned.join(', '), box.w - 60, `18px ${UI_FONT}`).slice(0, 2);
    lines.forEach((l, i) => text(ctx, l, cx, box.y + 420 + i * 24, 18, '#ffffff', 'center', UI_FONT, false));
  }
  if (phaseT > 30) text(ctx, s.rankUp ? 'Enter … da ist noch was' : 'Enter weiter', cx, box.y + box.h - 24, 17, '#bdbdbd', 'center', UI_FONT, false);
  const tPose = POSES[STYLES[gym].stance];
  const j = solvePose(tPose, 980, 640, -1);
  drawFigure(ctx, j, TRAINER_LOOKS[gym]);
  speech(ctx, line, j.head.x, j.head.y - 16, 20);
}

/** Rangaufstieg: Titel, Kämpfer und Trainer, bei Gürtel-Stilen wandert der Gürtel, bei Judo und Karate Verbeugung. */
export function drawRankUp(ctx: CanvasRenderingContext2D, gym: GymStyleId, rank: number, look: FigureLook, stance: string,
  phaseT: number, line: string): void {
  const g = GYMS[gym];
  ctx.fillStyle = 'rgba(0,0,0,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, { x: VIEW_W / 2 - 320, y: 50, w: 640, h: 180 }, true, 0.9);
  const k = Math.min(1, phaseT / 60);
  text(ctx, 'AUFSTIEG!', VIEW_W / 2, 110, 76 * (0.7 + 0.3 * Math.min(1, phaseT / 12)), g.sign.color);
  text(ctx, rankName(gym, rank).toUpperCase(), VIEW_W / 2, 186, 44, '#ffffff');
  drawShadow(ctx, 520, 38);
  drawFigure(ctx, solvePose(POSES[stance], 520, 640, 1), look);
  const st = POSES[STYLES[gym].stance];
  const bow = gym === 'judo' || gym === 'karate' ? Math.sin(Math.min(1, phaseT / 40) * Math.PI) : 0;
  const tPose = withAngles(st, { torso: st.a.torso + bow * 45, head: st.a.head + bow * 50 });
  drawShadow(ctx, 760, 38);
  drawFigure(ctx, solvePose(tPose, 760, 640, -1), TRAINER_LOOKS[gym]);
  const belts = BELTS[gym];
  if (belts) {
    // Der Gürtel wandert vom Trainer zum Kämpfer
    const color = belts[Math.min(belts.length, rank) - 1];
    const x = 700 - k * 180;
    const y = 470 - Math.sin(k * Math.PI) * 40;
    ctx.fillStyle = color;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 2;
    ctx.fillRect(x - 70, y - 9, 140, 18);
    ctx.strokeRect(x - 70, y - 9, 140, 18);
    if (gym === 'bjj') {
      ctx.fillStyle = color === '#111111' ? '#c62828' : '#111111';
      ctx.fillRect(x + 30, y - 9, 26, 18);
    }
  }
  const j = solvePose(tPose, 760, 640, -1);
  speech(ctx, line, j.head.x + 40, j.head.y - 20, 22);
  if (phaseT > 45) footer(ctx, 'Enter weiter');
}

import { drawFigure, type FigureLook } from './figure';
import { STANCES } from './poses';
import { solvePose } from './skeleton';
import { cachedLayer } from './texture';

/** Bildausschnitt des Porträts: so viele Figur-Punkte passen in den Kreis-Radius. */
const VIEW_R = 30;

/** Schwellungen und Schweiß in groben Stufen: so bleibt das Porträt zwischengespeichert und baut nur selten neu. */
const step = (v: number | undefined, n: number) => Math.round((v ?? 0) * n) / n;

/**
 * Kopf-Porträt: die Figur in Grundhaltung, Kopf in der Kreismitte, auf den Kreis beschnitten, mit Rahmen.
 * `facing` 1 schaut nach rechts, -1 nach links.
 */
export function drawPortrait(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, look: FigureLook, facing: 1 | -1): void {
  const shown: FigureLook = { outfit: look.outfit, colors: look.colors, bruise: step(look.bruise, 10), sweat: step(look.sweat, 4), cut: step(look.cut, 4) };
  const key = `portrait:${cx}:${cy}:${r}:${facing}:${JSON.stringify(shown)}`;
  const pad = 3;
  cachedLayer(ctx, key, cx - r - pad, cy - r - pad, 2 * (r + pad), 2 * (r + pad), (c) => paint(c, cx, cy, r, shown, facing));
}

function paint(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, look: FigureLook, facing: 1 | -1): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  // Hintergrund: dunkler Verlauf wie Hallenlicht von oben
  const bg = ctx.createLinearGradient(0, cy - r, 0, cy + r);
  bg.addColorStop(0, '#4a3a33');
  bg.addColorStop(1, '#161112');
  ctx.fillStyle = bg;
  ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
  const j = solvePose(STANCES.boxing, 0, 0, facing);
  const k = r / VIEW_R;
  ctx.translate(cx - j.head.x * k, cy - j.head.y * k);
  ctx.scale(k, k);
  drawFigure(ctx, j, look);
  ctx.restore();
  // Rahmen
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = look.colors.accent;
  ctx.stroke();
}

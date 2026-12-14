import type { Tally } from '../sim/tally';

/** Schrift des Trainers: Systemschriften mit Handschrift-Anmutung. */
const HAND = '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive';
const PENCIL = '#3b3a45';
export const SHEET_W = 280;
export const SHEET_H = 290;
/** Bis zu so vielen Strichen; darüber schreibt er die Zahl und kreist sie ein. */
const MAX_MARKS = 20;

/** Fünferbündel und Rest; null = zu viele, die Zahl wird geschrieben. */
export function tallyGroups(n: number): { groups: number; rest: number } | null {
  if (n > MAX_MARKS) return null;
  return { groups: Math.floor(n / 5), rest: n % 5 };
}

/** Bemerkung des Trainers unter dem Gesamtzettel (erste passende Regel). */
export function tallyNote(you: Tally, opp: Tally): string {
  if (you.thrown >= 10 && you.landed / you.thrown < 0.25) return 'Zu viel ins Leere.';
  if (opp.leg >= 6 && opp.leg > you.leg) return 'Die Lowkicks! Bein hoch, checken.';
  if (opp.td >= 2) return 'Er bringt dich zu leicht runter.';
  if (you.head >= 8 && you.body + you.leg < you.head / 4) return 'Nur Kopf – geh auch zum Körper.';
  if (you.landed > opp.landed) return 'Mehr getroffen als er. Gut.';
  if (opp.landed > you.landed) return 'Er war fleißiger.';
  return 'Ausgeglichen.';
}

/** Festes Wackeln (−1..1) aus einer Zahl: kein Zufall, nichts flackert. */
function wobble(k: number): number {
  const s = Math.sin(k * 12.9898 + 78.233) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}

function hand(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, align: CanvasTextAlign = 'left', maxWidth?: number): void {
  ctx.font = `${size}px ${HAND}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PENCIL;
  if (maxWidth) ctx.fillText(s, x, y, maxWidth);
  else ctx.fillText(s, x, y);
}

/** Strichliste um die Mitte `cx` auf Höhe `cy`. */
function marks(ctx: CanvasRenderingContext2D, n: number, cx: number, cy: number, seed: number): void {
  const g = tallyGroups(n);
  if (!g) {
    hand(ctx, String(n), cx, cy, 18, 'center');
    ctx.beginPath();
    ctx.ellipse(cx, cy, 20, 13, -0.15, 0.3, Math.PI * 2 + 0.1);
    ctx.stroke();
    return;
  }
  if (n === 0) {
    hand(ctx, '–', cx, cy, 16, 'center');
    return;
  }
  const step = 3.6;
  const groupW = 4 * step + 5;
  const width = g.groups * groupW + g.rest * step;
  let x = cx - width / 2;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const inGroup = i % 5;
    const w = wobble(seed * 31 + i);
    if (inGroup === 4) {
      // der fünfte quer durch die vier
      const x0 = x - 4 * step - 1;
      ctx.moveTo(x0, cy + 6 + w);
      ctx.lineTo(x + 1, cy - 6 - w);
      x += 5;
      continue;
    }
    ctx.moveTo(x + w * 0.6, cy - 8 + w);
    ctx.lineTo(x - w * 0.4, cy + 8 - w * 0.5);
    x += step;
  }
  ctx.stroke();
}

/**
 * Der Zettel des Trainers: links oben bei (x, y), leicht schräg.
 * `title` „Runde 2“ oder „Gesamt“; `note` nur auf dem Gesamtzettel.
 */
export function drawTallySheet(ctx: CanvasRenderingContext2D, x: number, y: number, title: string, you: Tally, opp: Tally, note?: string): void {
  ctx.save();
  ctx.translate(x + SHEET_W / 2, y + SHEET_H / 2);
  ctx.rotate(-0.035);
  ctx.translate(-SHEET_W / 2, -SHEET_H / 2);
  // Schatten, Papier, Linien, Rand
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(5, 7, SHEET_W, SHEET_H);
  ctx.fillStyle = '#f1e9d2';
  ctx.fillRect(0, 0, SHEET_W, SHEET_H);
  ctx.strokeStyle = 'rgba(90,130,190,0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let ly = 56; ly < SHEET_H - 6; ly += 36) {
    ctx.moveTo(0, ly);
    ctx.lineTo(SHEET_W, ly);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(200,70,70,0.35)';
  ctx.beginPath();
  ctx.moveTo(96, 0);
  ctx.lineTo(96, SHEET_H);
  ctx.stroke();
  // Klebestreifen
  ctx.fillStyle = 'rgba(235,230,200,0.75)';
  ctx.save();
  ctx.translate(SHEET_W / 2, -2);
  ctx.rotate(0.06);
  ctx.fillRect(-34, -9, 68, 20);
  ctx.restore();

  ctx.strokeStyle = PENCIL;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  const colYou = 145;
  const colOpp = 228;
  hand(ctx, title, 14, 34, 21);
  hand(ctx, 'Du', colYou, 34, 17, 'center');
  hand(ctx, 'Er', colOpp, 34, 17, 'center');
  const rows: [string, (t: Tally) => string | number][] = [
    ['Schläge', (t) => `${t.landed} von ${t.thrown}`],
    ['Kopf', (t) => t.head],
    ['Körper', (t) => t.body],
    ['Bein', (t) => t.leg],
    ['Takedowns', (t) => `${t.td} von ${t.tdTry}`],
  ];
  rows.forEach(([label, val], i) => {
    const ry = 74 + i * 36;
    hand(ctx, label, 10, ry, 15);
    [you, opp].forEach((t, s) => {
      const v = val(t);
      const cx = s === 0 ? colYou : colOpp;
      if (typeof v === 'number') marks(ctx, v, cx, ry, i * 2 + s);
      else hand(ctx, v, cx, ry, 15, 'center');
    });
  });
  if (note) {
    hand(ctx, note, 12, SHEET_H - 26, 15, 'left', SHEET_W - 24);
  }
  ctx.restore();
}

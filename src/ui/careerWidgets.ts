import { opponentStyle, styleRating } from '../career/opponent';
import { opponentById } from '../career/roster';
import { FIGHT_DAY, WEEKDAYS, placeOf, weekOf, weekdayOf, type CareerState, type Offer } from '../career/state';
import type { FighterProfile } from '../progress/types';
import { text } from '../render/hud';
import { STYLES } from '../sim/styles';
import { ACCENT, UI_FONT } from './widgets';

/** „Woche 2 · Mittwoch“ */
export function dayLabel(c: CareerState): string {
  return `Woche ${weekOf(c) + 1} · ${WEEKDAYS[weekdayOf(c)]}`;
}

/** Hat heute Abend einen Kampf, der noch nicht stattgefunden hat. */
export function fightTonight(c: CareerState): boolean {
  return weekdayOf(c) === FIGHT_DAY && !!c.booked && c.nightDoneWeek < weekOf(c);
}

export function energyColor(e: number): string {
  return e >= 60 ? '#66bb6a' : e >= 30 ? '#ffca28' : '#ef5350';
}

/** Energie-Balken mit Beschriftung links darüber. */
export function drawEnergy(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, energy: number): void {
  text(ctx, `Energie ${Math.round(energy)}`, x, y, 15, '#e0e0e0', 'left', UI_FONT, false);
  ctx.fillStyle = '#2a2326';
  ctx.fillRect(x, y + 12, w, 10);
  ctx.fillStyle = energyColor(energy);
  ctx.fillRect(x, y + 12, (w * Math.max(0, Math.min(100, energy))) / 100, 10);
}

/** Kurzbeschreibung eines Angebots: „Spinne“ · Platz 11 · BJJ · Außenseiter · Vorkampf */
export function offerText(p: FighterProfile, o: Offer): string {
  const opp = opponentById(o.opponent);
  if (!opp) return '';
  const parts = [`„${opp.nickname}“`, `Platz ${placeOf(p.career, o.opponent)}`, STYLES[opp.baseStyle].name,
    o.underdog ? 'du bist Außenseiter' : 'du bist Favorit', o.mainEvent ? 'Hauptkampf' : 'Vorkampf'];
  if (o.rival) parts.push('Rivale');
  if (o.rematch) parts.push('Revanche');
  return parts.join(' · ');
}

/** Wie stark ein Gegner im Vergleich zu dir ist (für Ranglisten-Anzeigen). */
export function ratingGap(p: FighterProfile, id: string): number {
  const opp = opponentById(id);
  return opp ? styleRating(opponentStyle(opp, weekOf(p.career))) - styleRating(p.stats) : 0;
}

/** Wochenkalender auf dem Wandkalender im Zuhause (330 × 260 ab x, y). */
export function drawCalendar(ctx: CanvasRenderingContext2D, c: CareerState, x: number, y: number): void {
  text(ctx, `WOCHE ${weekOf(c) + 1}`, x + 165, y + 24, 22, '#ffffff');
  const today = weekdayOf(c);
  WEEKDAYS.forEach((d, i) => {
    const cy = y + 62 + i * 27;
    const isToday = i === today;
    if (isToday) {
      ctx.fillStyle = 'rgba(229,57,53,0.18)';
      ctx.fillRect(x + 10, cy - 12, 310, 24);
    }
    ctx.globalAlpha = i < today ? 0.45 : 1;
    text(ctx, d, x + 20, cy, 16, isToday ? ACCENT : '#3a3330', 'left', UI_FONT, isToday);
    if (i === FIGHT_DAY) {
      const opp = c.booked ? opponentById(c.booked.opponent) : null;
      text(ctx, opp ? `Kampf: „${opp.nickname}“` : 'Kampfabend', x + 310, cy, 14, '#b71c1c', 'right', UI_FONT, !!opp);
    }
    ctx.globalAlpha = 1;
    if (i < today) {
      ctx.strokeStyle = '#8d6e63';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 16, cy);
      ctx.lineTo(x + 120, cy);
      ctx.stroke();
    }
  });
}

import type { KeyboardInput } from '../core/input';
import { FIGHT_DAY, WEEKDAYS, weekOf, weekdayOf } from '../career/state';
import { beginDay } from '../career/week';
import { opponentById } from '../career/roster';
import { VIEW_W } from '../render/arena';
import { drawHomeScene } from '../render/homeScene';
import { text } from '../render/hud';
import { drawEnergy, offerText } from './careerWidgets';
import { limitText } from '../career/weight';
import { injuryLine } from '../career/injury';
import { activeProfile, type GameContext } from './context';
import type { Screen } from './screens';
import { ACCENT, UI_FONT, footer, panel, wrapText } from './widgets';

/** Morgenmeldung nach dem Aufwachen: Tag, Energie, Neuigkeiten, Angebote. */
export class MorningScreen implements Screen {
  readonly name = 'morning';
  private t = 0;

  constructor(private ctx: GameContext, private next: () => Screen) {
    beginDay(activeProfile(ctx));
    void ctx.save();
  }

  tick(input: KeyboardInput): Screen | null {
    this.t++;
    const keys = input.consumeKeys();
    input.consumeText();
    input.sample();
    if (keys.has('Enter') || keys.has('Space') || keys.has('KeyJ') || keys.has('Escape')) return this.next();
    return null;
  }

  click(): Screen | null {
    return this.next();
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const p = activeProfile(this.ctx);
    const c = p.career;
    drawHomeScene(ctx, this.t, true);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, 0, VIEW_W, 720);
    const r = { x: VIEW_W / 2 - 400, y: 70, w: 800, h: 560 };
    panel(ctx, r, true, 0.92);
    text(ctx, `WOCHE ${weekOf(c) + 1} · ${WEEKDAYS[weekdayOf(c)].toUpperCase()}`, VIEW_W / 2, r.y + 48, 40, '#ffffff');
    const nightOver = weekdayOf(c) === FIGHT_DAY && c.nightDoneWeek >= weekOf(c) && !c.fresh;
    text(ctx, nightOver ? 'GUTEN ABEND' : c.fresh ? 'GUTEN MORGEN' : 'WEITER GEHT’S', VIEW_W / 2, r.y + 86, 18, ACCENT);
    drawEnergy(ctx, VIEW_W / 2 - 150, r.y + 112, 300, c.energy);
    let y = r.y + 150;
    if (c.fresh && c.energy < 100) {
      text(ctx, 'Noch nicht ganz erholt vom letzten Kampf.', VIEW_W / 2, y, 14, '#ffb74d', 'center', UI_FONT, false);
      y += 22;
    }
    const hurt = injuryLine(c);
    if (hurt) {
      text(ctx, hurt, VIEW_W / 2, y, 14, '#ff8a65', 'center', UI_FONT, false);
      y += 22;
    }
    y = Math.max(r.y + 190, y + 18);
    const lines: string[] = [];
    const news = nightOver ? ['Der Kampfabend ist vorbei. Zeit, nach Hause zu gehen und zu schlafen.'] : c.news;
    for (const n of news.length ? news : ['Nichts Neues. Ein guter Tag zum Trainieren.']) {
      lines.push(...wrapText(ctx, `• ${n}`, r.w - 80, `17px ${UI_FONT}`));
    }
    for (const l of lines.slice(0, 9)) {
      text(ctx, l, r.x + 40, y, 17, '#e0e0e0', 'left', UI_FONT, false);
      y += 26;
    }
    y += 10;
    if (c.offers.length) {
      text(ctx, 'ANGEBOT DES VERANSTALTERS', r.x + 40, y, 18, '#ffca28', 'left');
      y += 28;
      for (const o of c.offers) {
        text(ctx, offerText(p, o), r.x + 40, y, 16, '#ffffff', 'left', UI_FONT, false);
        y += 20;
        text(ctx, limitText(p, o.limit), r.x + 56, y, 14, '#ffca28', 'left', UI_FONT, false);
        y += 24;
      }
      text(ctx, 'Zusagen oder absagen im Underground – bis Freitag.', r.x + 40, y, 14, '#bdbdbd', 'left', UI_FONT, false);
    } else if (c.booked && weekdayOf(c) <= FIGHT_DAY) {
      const opp = opponentById(c.booked.opponent);
      text(ctx, `Samstag: dein Kampf gegen „${opp?.nickname ?? '?'}“.`, r.x + 40, y, 18, '#ffca28', 'left');
      if (!c.booked.weighIn && weekdayOf(c) < FIGHT_DAY) {
        text(ctx, `${limitText(p, c.booked.limit)} · Wiegen Freitagabend`, r.x + 40, y + 26, 15, '#ffffff', 'left', UI_FONT, false);
      }
    }
    footer(ctx, 'Enter weiter');
  }
}

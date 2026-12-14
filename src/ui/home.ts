import type { KeyboardInput } from '../core/input';
import { sleep } from '../career/week';
import { DIET_ENERGY, kgText, limitText, scaleWeight } from '../career/weight';
import { VIEW_W } from '../render/arena';
import { HOME_FLOOR, drawHomeScene } from '../render/homeScene';
import { text } from '../render/hud';
import { STYLES } from '../sim/styles';
import { dayLabel, drawCalendar, drawEnergy, fightTonight } from './careerWidgets';
import { activeProfile, type GameContext } from './context';
import { LockerScreen } from './locker';
import { STAT_LABELS } from '../progress/labels';
import { MorningScreen } from './morning';
import type { Screen } from './screens';
import { ACCENT, UI_FONT, playerLook, confirmBox, drawFighterIdle, footer, inRect, panel, wrap, type Rect } from './widgets';

const ITEMS = ['Schlafen', 'Spind', 'Essen', 'Zurück in die Stadt'] as const;

/** Die eigene Wohnung: Bett (Tag beenden), Spind, Essen (normal/knapp), Kalender. */
export class HomeScreen implements Screen {
  readonly name = 'home';
  private index: number;
  private t = 0;
  private _confirming = false;

  constructor(private ctx: GameContext, private back: () => Screen, start = 0) {
    this.index = Math.max(0, Math.min(ITEMS.length - 1, start));
  }

  get confirming(): boolean {
    return this._confirming;
  }

  private itemRect(i: number): Rect {
    return { x: 60, y: 150 + i * 62, w: 400, h: 54 };
  }

  private doSleep(): Screen {
    sleep(activeProfile(this.ctx));
    void this.ctx.save();
    return new MorningScreen(this.ctx, this.back);
  }

  private choose(i: number): Screen | null {
    if (i === 0) {
      const c = activeProfile(this.ctx).career;
      if (fightTonight(c) && !c.booked?.started) {
        this._confirming = true;
        return null;
      }
      return this.doSleep();
    }
    if (i === 1) return new LockerScreen(this.ctx, () => new HomeScreen(this.ctx, this.back, 1));
    if (i === 2) {
      const c = activeProfile(this.ctx).career;
      c.diet = !c.diet;
      void this.ctx.save();
      return null;
    }
    return this.back();
  }

  tick(input: KeyboardInput): Screen | null {
    this.t++;
    const keys = input.consumeKeys();
    input.consumeText();
    input.sample();
    const ok = keys.has('Enter') || keys.has('Space') || keys.has('KeyJ');
    if (this._confirming) {
      if (ok) return this.doSleep();
      if (keys.has('Escape')) this._confirming = false;
      return null;
    }
    if (keys.has('ArrowUp')) this.index = wrap(this.index, -1, ITEMS.length);
    if (keys.has('ArrowDown')) this.index = wrap(this.index, 1, ITEMS.length);
    if (ok) return this.choose(this.index);
    if (keys.has('Escape')) return this.back();
    return null;
  }

  click(x: number, y: number): Screen | null {
    if (this._confirming) return this.doSleep();
    for (let i = 0; i < ITEMS.length; i++) {
      if (!inRect(this.itemRect(i), x, y)) continue;
      if (this.index === i) return this.choose(i);
      this.index = i;
    }
    return null;
  }

  private hint(i: number): string {
    const c = activeProfile(this.ctx).career;
    if (i === 0) return `Tag beenden · morgen ${c.recovery[0] ?? 100} Energie`;
    if (i === 1) return 'Werte, Techniken, Aussehen';
    if (i === 2) return c.diet ? `abnehmen · morgens höchstens ${DIET_ENERGY} Energie · Enter: wieder normal` : 'Gewicht halten · Enter: knapp essen zum Abnehmen';
    return 'Raus auf die Straße';
  }

  /** Gewicht, Wasser und (mit Kampf) das Limit. */
  private drawWeight(ctx: CanvasRenderingContext2D, r: Rect): void {
    const c = activeProfile(this.ctx).career;
    panel(ctx, r, false, 0.94);
    const water = c.water >= 0.05 ? ` · ${kgText(c.water)} kg ausgeschwitzt` : '';
    text(ctx, `Gewicht ${kgText(scaleWeight(c))} kg${water}`, r.x + 16, r.y + 20, 14, '#e0e0e0', 'left', UI_FONT, false);
    const b = c.booked;
    const line = b ? `${limitText(activeProfile(this.ctx), b.limit)} · Wiegen Freitagabend` : 'Kein Kampf zugesagt – kein Limit.';
    text(ctx, line, r.x + 16, r.y + 44, 13, b ? '#ffca28' : '#9e9e9e', 'left', UI_FONT, false);
  }

  /** Kleine Übersicht: was das Fitnessstudio aufbaut. */
  private drawFitness(ctx: CanvasRenderingContext2D, r: Rect): void {
    const p = activeProfile(this.ctx);
    panel(ctx, r, false, 0.94);
    const rows: [string, number, string][] = [
      [STAT_LABELS.power, p.stats.power, '#ef5350'],
      [STAT_LABELS.cardio, p.stats.cardio, '#66bb6a'],
      ['Muskeln', p.fitness.muscle, '#ffb74d'],
    ];
    rows.forEach(([label, v, color], i) => {
      const y = r.y + 22 + i * 26;
      text(ctx, label, r.x + 16, y, 14, '#e0e0e0', 'left', UI_FONT, false);
      ctx.fillStyle = '#2a2326';
      ctx.fillRect(r.x + 130, y - 5, 200, 10);
      ctx.fillStyle = color;
      ctx.fillRect(r.x + 130, y - 5, 2 * Math.max(0, Math.min(100, v)), 10);
      text(ctx, String(Math.round(v)), r.x + r.w - 16, y, 14, '#ffffff', 'right', UI_FONT, false);
    });
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const p = activeProfile(this.ctx);
    const c = p.career;
    drawHomeScene(ctx, this.t);
    drawCalendar(ctx, c, 880, 120);
    drawFighterIdle(ctx, playerLook(p), STYLES[p.baseStyle].stance, 1000, HOME_FLOOR, this.t, 0.95, -1);

    text(ctx, 'ZUHAUSE', 60, 62, 46, ACCENT, 'left');
    text(ctx, dayLabel(c), 60, 104, 20, '#ffffff', 'left', UI_FONT);
    drawEnergy(ctx, 300, 96, 180, c.energy);
    for (let i = 0; i < ITEMS.length; i++) {
      const r = this.itemRect(i);
      const sel = i === this.index;
      panel(ctx, r, sel, 0.85);
      const label = i === 2 ? `Essen: ${c.diet ? 'knapp' : 'normal'}` : ITEMS[i];
      text(ctx, label, r.x + 18, r.y + 22, 24, sel ? '#ffffff' : '#cfcfcf', 'left');
      text(ctx, this.hint(i), r.x + 18, r.y + 44, 13, '#bdbdbd', 'left', UI_FONT, false);
    }
    this.drawFitness(ctx, { x: 60, y: 408, w: 400, h: 96 });
    this.drawWeight(ctx, { x: 60, y: 512, w: 400, h: 64 });
    if (fightTonight(c) && c.booked?.started) text(ctx, 'Dein abgebrochener Kampf zählt als Aufgabe.', VIEW_W / 2, 610, 22, '#ffb74d');
    else if (fightTonight(c)) text(ctx, 'Heute Abend ist dein Kampf – geh ins Underground!', VIEW_W / 2, 610, 22, '#ffca28');
    footer(ctx, '↑/↓ wählen · Enter los · Esc zurück in die Stadt');
    if (this._confirming) confirmBox(ctx, 'Du verpasst deinen Kampf!', 'Trotzdem schlafen? Enter ja · Esc nein');
  }
}

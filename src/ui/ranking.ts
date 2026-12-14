import type { KeyboardInput } from '../core/input';
import { opponentById, type OpponentDef } from '../career/roster';
import { FIGHT_DAY, PLAYER, weekOf, weekdayOf } from '../career/state';
import { acceptOffer, declineOffer, respectNeeded } from '../career/week';
import { WEIGH_DAY, limitText } from '../career/weight';
import { adviceDays, dayWord, injuryLine } from '../career/injury';
import { SUB_NAMES, techniqueById } from '../progress/techniques';
import type { FighterProfile } from '../progress/types';
import { VIEW_W, drawArena } from '../render/arena';
import type { FigureLook } from '../render/figure';
import { text } from '../render/hud';
import { STYLES } from '../sim/styles';
import { dayLabel, drawEnergy, offerText, ratingGap } from './careerWidgets';
import { activeProfile, type GameContext } from './context';
import type { Screen } from './screens';
import { UndergroundScreen } from './underground';
import { DocScreen } from './doc';
import { WeighInScreen } from './weighin';
import { ACCENT, UI_FONT, appearanceLook, drawFighterIdle, playerLook, footer, inRect, panel, wrap, wrapText, type Rect } from './widgets';

/** Aussehen eines Gegners mit seinem Zubehör. */
export function opponentLook(o: OpponentDef): FigureLook {
  return { ...appearanceLook(o.appearance), accessories: [...o.accessories] };
}

/** Kurzbeschreibung des Stil-Mixes: Grundstil plus Techniken aus anderen Stilen. */
export function mixText(o: OpponentDef): string {
  const extra = Object.values(o.loadout)
    .map((id) => techniqueById(id))
    .filter((t) => t && t.style !== o.baseStyle)
    .map((t) => `${t!.name} (${STYLES[t!.style].name})`);
  const subs = o.subs.map((s) => SUB_NAMES[s]);
  const parts = [STYLES[o.baseStyle].name];
  if (extra.length) parts.push(`dazu ${extra.join(', ')}`);
  if (subs.length) parts.push(`Submissions: ${subs.join(', ')}`);
  return parts.join(' · ');
}

function gapText(gap: number): [string, string] {
  if (gap > 15) return ['deutlich stärker als du', '#ef5350'];
  if (gap > 4) return ['stärker als du', '#ffb74d'];
  if (gap < -15) return ['deutlich schwächer als du', '#81c784'];
  if (gap < -4) return ['schwächer als du', '#a5d6a7'];
  return ['etwa so stark wie du', '#e0e0e0'];
}

/** Underground unter der Woche: Rangliste, Angebote zusagen/absagen, Trainingskampf. */
export class RankingScreen implements Screen {
  readonly name = 'ranking';
  private _selected = 0;
  private _view: number;
  private t = 0;

  constructor(private ctx: GameContext, private back: () => Screen) {
    const c = activeProfile(ctx).career;
    const focus = c.offers[0]?.opponent ?? c.booked?.opponent ?? PLAYER;
    this._view = Math.max(0, c.ladder.indexOf(focus));
  }

  private get p(): FighterProfile {
    return activeProfile(this.ctx);
  }

  get actions(): string[] {
    const out: string[] = [];
    const c = this.p.career;
    // Freitagabend: Wiegen im Hinterzimmer (einmal)
    if (weekdayOf(c) === WEIGH_DAY && c.booked && !c.booked.weighIn) out.push('weigh');
    this.p.career.offers.forEach((_, i) => out.push(`accept:${i}`, `decline:${i}`));
    // Verletzt: der Doc sitzt hinten
    if (adviceDays(c) > 0) out.push('doc');
    out.push('training', 'back');
    return out;
  }

  get selected(): number {
    return this._selected;
  }

  get view(): number {
    return this._view;
  }

  private select(i: number): void {
    const a = this.actions;
    this._selected = wrap(i, 0, a.length);
    const m = /^(accept|decline):(\d+)$/.exec(a[this._selected]);
    if (m) {
      const o = this.p.career.offers[Number(m[2])];
      if (o) this._view = this.p.career.ladder.indexOf(o.opponent);
    }
  }

  private run(action: string): Screen | null {
    const m = /^(accept|decline):(\d+)$/.exec(action);
    if (m) {
      if (m[1] === 'accept') acceptOffer(this.p, Number(m[2]));
      else declineOffer(this.p, Number(m[2]));
      void this.ctx.save();
      this._selected = 0;
      this.select(0);
      return null;
    }
    if (action === 'weigh') {
      this._selected = 0;
      return new WeighInScreen(this.ctx, () => new RankingScreen(this.ctx, this.back));
    }
    if (action === 'doc') return new DocScreen(this.ctx, () => new RankingScreen(this.ctx, this.back));
    if (action === 'training') return new UndergroundScreen(this.ctx, () => new RankingScreen(this.ctx, this.back));
    return this.back();
  }

  tick(input: KeyboardInput): Screen | null {
    this.t++;
    const keys = input.consumeKeys();
    input.consumeText();
    input.sample();
    const n = this.p.career.ladder.length;
    if (keys.has('ArrowUp')) this.select(this._selected - 1);
    if (keys.has('ArrowDown')) this.select(this._selected + 1);
    if (keys.has('ArrowLeft')) this._view = wrap(this._view, -1, n);
    if (keys.has('ArrowRight')) this._view = wrap(this._view, 1, n);
    if (keys.has('Enter') || keys.has('Space') || keys.has('KeyJ')) return this.run(this.actions[this._selected]);
    if (keys.has('Escape')) return this.back();
    return null;
  }

  // ---------------------------------------------------------------- Layout

  private rowRect(i: number): Rect {
    return { x: 40, y: 128 + i * 40, w: 480, h: 36 };
  }

  private actionRect(i: number): Rect {
    const all = this.actions;
    // Zusagen und Absagen teilen sich eine Zeile
    const rowOf = (x: string) => x.replace(/^(accept|decline):/, 'offer:');
    const rows = [...new Set(all.map(rowOf))];
    const a = all[i];
    const y = 430 + rows.indexOf(rowOf(a)) * 50;
    if (a.startsWith('accept:')) return { x: 560, y, w: 470, h: 44 };
    if (a.startsWith('decline:')) return { x: 1040, y, w: 200, h: 44 };
    return { x: 560, y, w: 680, h: 44 };
  }

  click(x: number, y: number): Screen | null {
    for (let i = 0; i < this.p.career.ladder.length; i++) {
      if (inRect(this.rowRect(i), x, y)) {
        this._view = i;
        return null;
      }
    }
    const a = this.actions;
    for (let i = 0; i < a.length; i++) {
      if (!inRect(this.actionRect(i), x, y)) continue;
      if (this._selected === i) return this.run(a[i]);
      this.select(i);
    }
    return null;
  }

  // ---------------------------------------------------------------- Zeichnen

  private status(): string {
    const c = this.p.career;
    const wd = weekdayOf(c);
    if (wd === FIGHT_DAY) return c.nightDoneWeek >= weekOf(c) ? 'Kampfabend vorbei.' : 'Heute Kampfabend – du stehst nicht auf der Karte.';
    if (wd > FIGHT_DAY) return 'Sonntag: Ruhetag. Am Montag kommt das nächste Angebot.';
    if (c.booked) return `Zugesagt: Samstag gegen „${opponentById(c.booked.opponent)?.nickname ?? '?'}“.`;
    if (!c.offers.length) return 'Diese Woche kein offenes Angebot.';
    return c.offers.length > 1 ? 'Der Veranstalter bietet dir zwei Kämpfe an – such dir einen aus:' : 'Angebot des Veranstalters für Samstag:';
  }

  private drawLadder(ctx: CanvasRenderingContext2D): void {
    const c = this.p.career;
    c.ladder.forEach((id, i) => {
      const r = this.rowRect(i);
      const me = id === PLAYER;
      const o = opponentById(id);
      const sel = i === this._view;
      panel(ctx, r, sel, me ? 0.95 : 0.8);
      if (me) {
        ctx.fillStyle = 'rgba(102,187,106,0.22)';
        ctx.fillRect(r.x, r.y, r.w, r.h);
      }
      const place = i + 1;
      text(ctx, String(place), r.x + 26, r.y + 19, 20, place === 1 ? '#ffd54f' : '#ffffff');
      text(ctx, me ? `DU · ${this.p.name}` : `„${o?.nickname}“`, r.x + 56, r.y + 19, 18, me ? '#a5d6a7' : '#ffffff', 'left', UI_FONT, me);
      const tag = o?.rival ? 'RIVALE · ' : place === 1 && o ? 'CHAMPION · ' : '';
      const right = me || !o ? '' : `${tag}${STYLES[o.baseStyle].name}`;
      const rightCol = o?.rival ? '#f48fb1' : place === 1 ? '#ffd54f' : '#bdbdbd';
      text(ctx, right, r.x + r.w - 12, r.y + 19, 13, rightCol, 'right', UI_FONT, !!tag);
      const need = respectNeeded(place);
      if (!me && need > c.respect && place < c.ladder.indexOf(PLAYER) + 1) {
        text(ctx, `gesperrt bis Respekt ${need}`, r.x + r.w - 150, r.y + 19, 12, '#ffb74d', 'right', UI_FONT, false);
      }
    });
  }

  private drawDetail(ctx: CanvasRenderingContext2D): void {
    const p = this.p;
    const c = p.career;
    const id = c.ladder[this._view];
    const r = { x: 560, y: 124, w: 680, h: 250 };
    panel(ctx, r, false, 0.88);
    if (id === PLAYER) {
      drawFighterIdle(ctx, playerLook(p), STYLES[p.baseStyle].stance, r.x + 90, r.y + 236, this.t, 0.62, 1);
      text(ctx, p.name.toUpperCase(), r.x + 190, r.y + 34, 30, '#a5d6a7', 'left');
      text(ctx, `Platz ${this._view + 1} · Grundstil ${STYLES[p.baseStyle].name}`, r.x + 190, r.y + 70, 17, '#ffffff', 'left', UI_FONT, false);
      text(ctx, `Bilanz ${c.record.wins} Siege · ${c.record.losses} Niederlagen · ${c.record.draws} Unentschieden`, r.x + 190, r.y + 100, 15, '#e0e0e0', 'left', UI_FONT, false);
      const hint = 'Trainiere, um stärker zu werden. Siege gegen besser Platzierte bringen Respekt.';
      wrapText(ctx, hint, 460, `14px ${UI_FONT}`).forEach((l, i) => text(ctx, l, r.x + 190, r.y + 130 + i * 22, 14, '#bdbdbd', 'left', UI_FONT, false));
      return;
    }
    const o = opponentById(id)!;
    drawFighterIdle(ctx, opponentLook(o), STYLES[o.baseStyle].stance, r.x + 90, r.y + 236, this.t, 0.62, 1);
    text(ctx, `„${o.nickname.toUpperCase()}“`, r.x + 190, r.y + 32, 28, o.rival ? '#f48fb1' : ACCENT, 'left');
    text(ctx, `${o.name} · Platz ${this._view + 1} · ${o.weight} kg${o.rival ? ' · dein Rivale' : ''}`, r.x + 190, r.y + 64, 17, '#ffffff', 'left', UI_FONT, false);
    let y = r.y + 92;
    for (const l of wrapText(ctx, o.origin, 460, `15px ${UI_FONT}`).slice(0, 2)) {
      text(ctx, l, r.x + 190, y, 15, '#e0e0e0', 'left', UI_FONT, false);
      y += 21;
    }
    y += 6;
    for (const l of wrapText(ctx, mixText(o), 460, `14px ${UI_FONT}`).slice(0, 2)) {
      text(ctx, l, r.x + 190, y, 14, '#90caf9', 'left', UI_FONT, false);
      y += 20;
    }
    const [gap, col] = gapText(ratingGap(p, id));
    text(ctx, `Wirkt ${gap}.`, r.x + 190, r.y + 200, 15, col, 'left', UI_FONT);
    const met = c.met[id];
    text(ctx, met ? `Gegen dich: ${met.losses} Siege · ${met.wins} Niederlagen` : 'Ihr habt noch nie gegeneinander gekämpft.',
      r.x + 190, r.y + 226, 14, '#bdbdbd', 'left', UI_FONT, false);
    const block = c.blocks[id];
    if (block && (c.day < block.untilDay || block.units < 3)) {
      const days = Math.max(0, block.untilDay - c.day);
      text(ctx, `Revanche frühestens in ${days} Tagen und nach ${Math.max(0, 3 - block.units)} weiteren Einheiten.`, r.x + r.w - 16, r.y + 18, 12, '#ffb74d', 'right', UI_FONT, false);
    }
  }

  private drawActions(ctx: CanvasRenderingContext2D): void {
    const p = this.p;
    const c = p.career;
    text(ctx, this.status(), 560, 404, 17, '#ffca28', 'left', UI_FONT);
    const rest = adviceDays(c);
    if (rest > 0) text(ctx, `Doc: noch ${dayWord(rest)} Pause`, 1240, 404, 14, '#ffb74d', 'right', UI_FONT, false);
    this.actions.forEach((a, i) => {
      const r = this.actionRect(i);
      const sel = i === this._selected;
      panel(ctx, r, sel, 0.85);
      let label = '';
      let sub = '';
      if (a.startsWith('accept:')) {
        const o = c.offers[Number(a.slice(7))];
        label = 'Zusagen';
        sub = offerText(p, o);
      } else if (a.startsWith('decline:')) {
        label = 'Absagen';
        sub = c.offers[Number(a.slice(8))]?.underdog ? '−3 Respekt' : 'ohne Folgen';
      } else if (a === 'weigh') {
        label = 'Wiegen im Hinterzimmer';
        sub = c.booked ? limitText(p, c.booked.limit) : '';
      } else if (a === 'doc') {
        label = 'Doc im Hinterzimmer';
        sub = injuryLine(c);
      } else if (a === 'training') {
        label = 'Trainingskampf';
        sub = '−20 Energie · freie Wahl von Stil und Stärke · kein Fortschritt';
      } else {
        label = 'Zurück in die Stadt';
      }
      text(ctx, label, r.x + 14, r.y + (sub ? 15 : 22), 19, sel ? '#ffffff' : '#cfcfcf', 'left');
      if (sub) text(ctx, sub, r.x + 14, r.y + 34, 12, '#bdbdbd', 'left', UI_FONT, false);
      if (a.startsWith('accept:')) {
        const o = c.offers[Number(a.slice(7))];
        if (o) text(ctx, limitText(p, o.limit), r.x + r.w - 12, r.y + 15, 12, '#ffca28', 'right', UI_FONT, false);
      }
    });
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const c = this.p.career;
    drawArena(ctx, this.t, 0.1, 0.25);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, VIEW_W, 720);
    text(ctx, 'UNDERGROUND', 40, 50, 46, ACCENT, 'left');
    text(ctx, `Rangliste · ${dayLabel(c)}`, 40, 96, 20, '#ffffff', 'left', UI_FONT);
    text(ctx, `Bekanntheit ${c.fame}`, 560, 44, 18, '#ffffff', 'left', UI_FONT);
    text(ctx, `Respekt ${c.respect}`, 740, 44, 18, '#ffffff', 'left', UI_FONT);
    text(ctx, `Bilanz ${c.record.wins}–${c.record.losses}–${c.record.draws}`, 900, 44, 18, '#ffffff', 'left', UI_FONT);
    drawEnergy(ctx, 1060, 36, 180, c.energy);
    this.drawLadder(ctx);
    this.drawDetail(ctx);
    this.drawActions(ctx);
    footer(ctx, '↑/↓ wählen · ←/→ Kämpfer ansehen · Enter bestätigen · Esc zurück in die Stadt');
  }
}

import type { KeyboardInput } from '../core/input';
import { rankName } from '../progress/training';
import type { FighterProfile } from '../progress/types';
import { VIEW_H, VIEW_W } from '../render/arena';
import { text } from '../render/hud';
import { SLOT_COUNT, type SlotIndex } from '../save/store';
import { STYLES, STYLE_ORDER } from '../sim/styles';
import type { Enter, GameContext } from './context';
import { CreateScreen } from './create';
import type { Screen } from './screens';
import {
  ACCENT, UI_FONT, appearanceLook, backdrop, button, confirmBox, drawFighterIdle, footer, heading, inRect, panel, wrap, type Rect,
} from './widgets';

/** Drei Speicherplätze: Kämpfer wählen, neu anlegen oder (mit Bestätigung) löschen. */
export class SlotScreen implements Screen {
  readonly name = 'slots';
  private index = 0;
  private t = 0;
  private confirmFor: number | null = null;
  /** Einmaliger Hinweis (Spielstand nur im Browser), beim ersten Öffnen aus dem Kontext übernommen. */
  private readonly notice: string | null;

  constructor(private ctx: GameContext, private enter: Enter, private back: () => Screen) {
    this.notice = ctx.notice;
    ctx.notice = null;
    const first = ctx.active ?? ctx.slots.findIndex((p) => p);
    this.index = first >= 0 ? first : 0;
  }

  get confirming(): boolean {
    return this.confirmFor !== null;
  }

  private card(i: number): Rect {
    const w = 330;
    const gap = 30;
    const x0 = (VIEW_W - (SLOT_COUNT * w + (SLOT_COUNT - 1) * gap)) / 2;
    return { x: x0 + i * (w + gap), y: 150, w, h: 430 };
  }

  private deleteRect(i: number): Rect {
    const c = this.card(i);
    return { x: c.x + c.w / 2 - 80, y: c.y + c.h + 14, w: 160, h: 44 };
  }

  private yesNo(): [Rect, Rect] {
    return [
      { x: VIEW_W / 2 - 230, y: VIEW_H / 2 + 26, w: 200, h: 56 },
      { x: VIEW_W / 2 + 30, y: VIEW_H / 2 + 26, w: 200, h: 56 },
    ];
  }

  private open(i: number): Screen {
    const p = this.ctx.slots[i];
    if (p) {
      this.ctx.active = i;
      return this.enter(this.ctx);
    }
    return new CreateScreen(this.ctx, i, this.enter, () => new SlotScreen(this.ctx, this.enter, this.back));
  }

  private remove(i: number): void {
    this.ctx.slots[i] = null;
    if (this.ctx.active === i) this.ctx.active = null;
    void this.ctx.store.saveSlot(i as SlotIndex, null);
    this.confirmFor = null;
  }

  tick(input: KeyboardInput): Screen | null {
    this.t++;
    const keys = input.consumeKeys();
    input.consumeText();
    input.sample();
    if (this.confirmFor !== null) {
      if (keys.has('KeyJ')) this.remove(this.confirmFor);
      else if (keys.has('KeyN') || keys.has('Escape')) this.confirmFor = null;
      return null;
    }
    if (keys.has('ArrowLeft')) this.index = wrap(this.index, -1, SLOT_COUNT);
    if (keys.has('ArrowRight')) this.index = wrap(this.index, 1, SLOT_COUNT);
    if ((keys.has('Delete') || keys.has('Backspace') || keys.has('KeyX')) && this.ctx.slots[this.index]) this.confirmFor = this.index;
    else if (keys.has('Enter') || keys.has('Space') || keys.has('KeyJ')) return this.open(this.index);
    if (keys.has('Escape')) return this.back();
    return null;
  }

  click(x: number, y: number): Screen | null {
    if (this.confirmFor !== null) {
      const [yes, no] = this.yesNo();
      if (inRect(yes, x, y)) this.remove(this.confirmFor);
      else if (inRect(no, x, y)) this.confirmFor = null;
      return null;
    }
    for (let i = 0; i < SLOT_COUNT; i++) {
      if (this.ctx.slots[i] && inRect(this.deleteRect(i), x, y)) {
        this.index = i;
        this.confirmFor = i;
        return null;
      }
      if (inRect(this.card(i), x, y)) {
        if (this.index === i) return this.open(i);
        this.index = i;
      }
    }
    return null;
  }

  private drawCard(ctx: CanvasRenderingContext2D, i: number, p: FighterProfile | null): void {
    const r = this.card(i);
    const sel = i === this.index;
    panel(ctx, r, sel);
    text(ctx, `PLATZ ${i + 1}`, r.x + r.w / 2, r.y + 28, 20, sel ? ACCENT : '#9e9e9e');
    if (!p) {
      text(ctx, '+', r.x + r.w / 2, r.y + 200, 120, sel ? '#ffffff' : '#616161');
      text(ctx, 'NEUER KÄMPFER', r.x + r.w / 2, r.y + 300, 30, sel ? '#ffffff' : '#9e9e9e');
      return;
    }
    const style = STYLES[p.baseStyle];
    drawFighterIdle(ctx, appearanceLook(p.appearance), style.stance, r.x + r.w / 2 - 10, r.y + 300, this.t + i * 40, 1.05);
    text(ctx, p.name.toUpperCase(), r.x + r.w / 2, r.y + 334, 34, '#ffffff');
    text(ctx, `Grundstil: ${style.name}`, r.x + r.w / 2, r.y + 366, 18, '#e0e0e0', 'center', UI_FONT, false);
    const trained = STYLE_ORDER.filter((g) => (p.ranks[g]?.rank ?? 0) > 0);
    trained.slice(0, 2).forEach((g, k) => {
      text(ctx, `${STYLES[g].name}: ${rankName(g, p.ranks[g]!.rank)}`, r.x + r.w / 2, r.y + 392 + k * 20, 16, '#bdbdbd', 'center', UI_FONT, false);
    });
    if (trained.length > 2) text(ctx, `+ ${trained.length - 2} weitere Gyms`, r.x + r.w - 12, r.y + 28, 14, '#9e9e9e', 'right', UI_FONT, false);
    button(ctx, 'LÖSCHEN', this.deleteRect(i), false, 20);
  }

  draw(ctx: CanvasRenderingContext2D): void {
    backdrop(ctx, 'boxing', this.t, 0.66);
    heading(ctx, 'MEIN KÄMPFER', 'Wähle einen Platz');
    for (let i = 0; i < SLOT_COUNT; i++) this.drawCard(ctx, i, this.ctx.slots[i] ?? null);
    footer(ctx, '←/→ wählen · Enter spielen oder anlegen · Entf löschen · Esc zurück');
    if (this.notice) {
      ctx.fillStyle = 'rgba(60,44,0,0.92)';
      ctx.fillRect(60, 641, VIEW_W - 120, 32);
      ctx.strokeStyle = '#fdd835';
      ctx.lineWidth = 2;
      ctx.strokeRect(60, 641, VIEW_W - 120, 32);
      text(ctx, this.notice, VIEW_W / 2, 658, 15, '#fff59d', 'center', UI_FONT, false);
    }
    if (this.confirmFor !== null) {
      const p = this.ctx.slots[this.confirmFor];
      confirmBox(ctx, 'Wirklich löschen? J/N', `${p?.name ?? ''} ist danach weg.`);
      const [yes, no] = this.yesNo();
      button(ctx, 'JA (J)', yes, false, 26);
      button(ctx, 'NEIN (N)', no, true, 26);
    }
  }
}

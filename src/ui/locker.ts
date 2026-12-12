import type { KeyboardInput } from '../core/input';
import { GYMS } from '../gyms/data';
import { STAT_LABELS } from '../progress/labels';
import { REQUIRED_SLOTS, SUB_NAMES, TECHNIQUES, techniqueById } from '../progress/techniques';
import { MAX_RANK, rankName, statCap, type StatKey } from '../progress/training';
import type { SlotId } from '../progress/types';
import { VIEW_W } from '../render/arena';
import { text } from '../render/hud';
import { STYLES, STYLE_ORDER } from '../sim/styles';
import type { SubFamily } from '../sim/types';
import { activeProfile, type GameContext } from './context';
import { CreateScreen } from './create';
import type { Screen } from './screens';
import { ACCENT, UI_FONT, playerLook, backdrop, drawFighterIdle, footer, heading, inRect, panel, wrap, type Rect } from './widgets';

/** Tasten-Plätze in der Reihenfolge des Spinds. */
export const LOCKER_SLOTS: SlotId[] = ['j', 'k', 'l', 'downK', 'downL', 'clinchJ', 'clinchK', 'clinchL', 'shoot', 'clinchTakedown', 'pullGuard'];
const SLOT_LABEL: Record<SlotId, string> = {
  j: 'J', k: 'K', l: 'L', downK: 'S + K', downL: 'S + L', clinchJ: 'Clinch J', clinchK: 'Clinch K', clinchL: 'Clinch L',
  shoot: 'Shoot: zum Gegner + I', clinchTakedown: 'Clinch I', pullGuard: 'Clinch S + I',
};
const SUB_ORDER = Object.keys(SUB_NAMES) as SubFamily[];

/** Eine Zeile im Spind: Platz, Submission, Aussehen oder Zurück. */
export type LockerRow = `slot:${SlotId}` | `sub:${SubFamily}` | 'look' | 'back';

const ROW_H = 30;
const LIST: Rect = { x: 700, y: 132, w: 550, h: 0 };
/** Darunter beginnt die Fußzeile. */
const LIST_BOTTOM = 672;

/** Spind: Werte mit Decken, Ränge aller Gyms, Belegung der Tasten-Plätze, Submissions an/aus und Aussehen. */
export class LockerScreen implements Screen {
  readonly name = 'locker';
  private index: number;
  private t = 0;
  /** Ungespeicherte Änderungen: gespeichert wird einmal beim Verlassen, nicht bei jedem ←/→. */
  private dirty = false;

  constructor(private ctx: GameContext, private back: () => Screen, start = 0) {
    this.index = Math.max(0, Math.min(this.rows.length - 1, start));
  }

  /** Gelernte Submission-Familien (eingeschaltet oder nicht). */
  private learnedSubs(): SubFamily[] {
    const p = activeProfile(this.ctx);
    const known = new Set(p.known.map((id) => techniqueById(id)?.sub));
    return SUB_ORDER.filter((s) => known.has(s));
  }

  get rows(): LockerRow[] {
    return [...LOCKER_SLOTS.map((s) => `slot:${s}` as const), ...this.learnedSubs().map((s) => `sub:${s}` as const), 'look', 'back'];
  }

  get row(): number {
    return this.index;
  }

  /** Mögliche Belegungen eines Platzes: gelernte Techniken dafür, bei freien Plätzen auch „leer“. */
  private options(slot: SlotId): (string | null)[] {
    const p = activeProfile(this.ctx);
    const ids: (string | null)[] = TECHNIQUES.filter((t) => t.slot === slot && p.known.includes(t.id)).map((t) => t.id);
    if (!REQUIRED_SLOTS.includes(slot)) ids.push(null);
    return ids;
  }

  private change(row: LockerRow, d: number): void {
    const p = activeProfile(this.ctx);
    if (row.startsWith('slot:')) {
      const slot = row.slice(5) as SlotId;
      const opts = this.options(slot);
      if (opts.length < 2) return;
      const i = opts.indexOf(p.loadout[slot] ?? null);
      p.loadout[slot] = opts[i < 0 ? 0 : wrap(i, d, opts.length)];
      this.dirty = true;
    } else if (row.startsWith('sub:')) {
      const sub = row.slice(4) as SubFamily;
      p.subs = p.subs.includes(sub) ? p.subs.filter((s) => s !== sub) : [...p.subs, sub];
      this.dirty = true;
    }
  }

  private leave(): Screen {
    if (this.dirty) void this.ctx.save();
    this.dirty = false;
    return this.back();
  }

  private activate(): Screen | null {
    const row = this.rows[this.index];
    if (row === 'back') return this.leave();
    if (row === 'look') {
      if (this.dirty) void this.ctx.save();
      this.dirty = false;
      const here = this.index;
      return CreateScreen.editAppearance(this.ctx, activeProfile(this.ctx), () => new LockerScreen(this.ctx, this.back, here));
    }
    this.change(row, 1);
    return null;
  }

  tick(input: KeyboardInput): Screen | null {
    this.t++;
    const keys = input.consumeKeys();
    input.consumeText();
    input.sample();
    const n = this.rows.length;
    if (keys.has('ArrowUp')) this.index = wrap(this.index, -1, n);
    if (keys.has('ArrowDown')) this.index = wrap(this.index, 1, n);
    if (keys.has('ArrowLeft')) this.change(this.rows[this.index], -1);
    if (keys.has('ArrowRight')) this.change(this.rows[this.index], 1);
    if (keys.has('Enter') || keys.has('Space') || keys.has('KeyJ')) return this.activate();
    if (keys.has('Escape')) return this.leave();
    return null;
  }

  /** Zeilenhöhe: 30, bei vielen Zeilen enger, damit die Liste über der Fußzeile endet. */
  private get rowH(): number {
    return Math.min(ROW_H, Math.floor((LIST_BOTTOM - LIST.y - 52) / this.rows.length));
  }

  private rowRect(i: number): Rect {
    const h = this.rowH;
    return { x: LIST.x + 10, y: LIST.y + 40 + i * h, w: LIST.w - 20, h: h - 4 };
  }

  /** Unterkante des Listen-Kastens. */
  get listBottom(): number {
    return LIST.y + 52 + this.rows.length * this.rowH;
  }

  click(x: number, y: number): Screen | null {
    for (let i = 0; i < this.rows.length; i++) {
      if (!inRect(this.rowRect(i), x, y)) continue;
      if (this.index !== i) {
        this.index = i;
        return null;
      }
      const row = this.rows[i];
      if (row.startsWith('slot:')) {
        this.change(row, x < this.rowRect(i).x + this.rowRect(i).w * 0.6 ? -1 : 1);
        return null;
      }
      return this.activate();
    }
    return null;
  }

  // ---------------------------------------------------------------- Zeichnen

  private drawStats(ctx: CanvasRenderingContext2D): void {
    const p = activeProfile(this.ctx);
    const r = { x: 30, y: 132, w: 400, h: 350 };
    panel(ctx, r, false, 0.82);
    text(ctx, 'WERTE', r.x + 16, r.y + 20, 20, ACCENT, 'left');
    text(ctx, 'Wert / Decke', r.x + r.w - 16, r.y + 20, 13, '#9e9e9e', 'right', UI_FONT, false);
    (Object.keys(STAT_LABELS) as StatKey[]).forEach((k, i) => {
      const y = r.y + 48 + i * 23;
      const v = p.stats[k];
      const cap = statCap(p, k);
      text(ctx, STAT_LABELS[k], r.x + 16, y, 14, '#e0e0e0', 'left', UI_FONT, false);
      const bx = r.x + 168;
      const bw = 150;
      ctx.fillStyle = '#2a2326';
      ctx.fillRect(bx, y - 5, bw, 10);
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(bx, y - 5, (bw * cap) / 100, 10);
      ctx.fillStyle = v >= cap - 0.5 ? '#fdd835' : '#66bb6a';
      ctx.fillRect(bx, y - 5, (bw * v) / 100, 10);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx + (bw * cap) / 100 - 1, y - 8, 2, 16);
      text(ctx, `${Math.round(v)} / ${Math.round(cap)}`, r.x + r.w - 16, y, 13, '#bdbdbd', 'right', UI_FONT, false);
    });
    // Muskeln aus dem Fitnessstudio (Eisenwerk)
    const y = r.y + 48 + Object.keys(STAT_LABELS).length * 23;
    const m = p.fitness.muscle;
    text(ctx, 'Muskeln', r.x + 16, y, 14, '#ffcc80', 'left', UI_FONT, false);
    ctx.fillStyle = '#2a2326';
    ctx.fillRect(r.x + 168, y - 5, 150, 10);
    ctx.fillStyle = '#ffb74d';
    ctx.fillRect(r.x + 168, y - 5, (150 * m) / 100, 10);
    text(ctx, `${Math.round(m)} / 100`, r.x + r.w - 16, y, 13, '#bdbdbd', 'right', UI_FONT, false);
  }

  private drawRanks(ctx: CanvasRenderingContext2D): void {
    const p = activeProfile(this.ctx);
    const r = { x: 30, y: 494, w: 400, h: 190 };
    panel(ctx, r, false, 0.82);
    text(ctx, 'RÄNGE', r.x + 16, r.y + 20, 20, ACCENT, 'left');
    STYLE_ORDER.forEach((g, i) => {
      const y = r.y + 46 + i * 20;
      const rank = p.ranks[g]?.rank ?? 0;
      text(ctx, GYMS[g].name, r.x + 16, y, 14, rank ? '#e0e0e0' : '#757575', 'left', UI_FONT, false);
      const label = rank ? `${rankName(g, rank)} (${rank}/${MAX_RANK})` : '–';
      text(ctx, label, r.x + r.w - 16, y, 14, rank ? GYMS[g].sign.color : '#757575', 'right', UI_FONT, false);
    });
  }

  private rowLabel(row: LockerRow): [string, string, string] {
    const p = activeProfile(this.ctx);
    if (row === 'look') return ['Aussehen ändern', '', '#ffffff'];
    if (row === 'back') return ['Zurück in die Stadt', '', '#ffffff'];
    if (row.startsWith('sub:')) {
      const sub = row.slice(4) as SubFamily;
      const on = p.subs.includes(sub);
      return [`Submission ${SUB_NAMES[sub]}`, on ? 'AN' : 'AUS', on ? '#a5d6a7' : '#ef9a9a'];
    }
    const slot = row.slice(5) as SlotId;
    const opts = this.options(slot);
    if (!opts.some((o) => o)) return [SLOT_LABEL[slot], 'noch nichts gelernt', '#757575'];
    const t = techniqueById(p.loadout[slot]);
    if (!t) return [SLOT_LABEL[slot], '– leer –', '#9e9e9e'];
    return [SLOT_LABEL[slot], `${t.name} · ${STYLES[t.style].name}`, '#ffffff'];
  }

  private drawList(ctx: CanvasRenderingContext2D): void {
    const rows = this.rows;
    panel(ctx, { ...LIST, h: this.listBottom - LIST.y }, false, 0.82);
    text(ctx, 'TECHNIKEN', LIST.x + 16, LIST.y + 20, 20, ACCENT, 'left');
    text(ctx, '←/→ wechselt die Technik', LIST.x + LIST.w - 16, LIST.y + 20, 13, '#9e9e9e', 'right', UI_FONT, false);
    rows.forEach((row, i) => {
      const r = this.rowRect(i);
      const sel = i === this.index;
      if (sel) panel(ctx, r, true, 0.5);
      const [label, value, color] = this.rowLabel(row);
      const isSlot = row.startsWith('slot:');
      text(ctx, label, r.x + 12, r.y + r.h / 2 + 1, 15, sel ? '#ffffff' : isSlot ? '#bdbdbd' : '#e0e0e0', 'left', UI_FONT, false);
      if (value) text(ctx, value, r.x + r.w - (sel && isSlot ? 34 : 12), r.y + r.h / 2 + 1, 15, color, 'right', UI_FONT, false);
      if (sel && isSlot && this.options(row.slice(5) as SlotId).length > 1) {
        text(ctx, '◀', r.x + 170, r.y + r.h / 2 + 1, 15, ACCENT, 'center', UI_FONT, false);
        text(ctx, '▶', r.x + r.w - 16, r.y + r.h / 2 + 1, 15, ACCENT, 'center', UI_FONT, false);
      }
    });
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const p = activeProfile(this.ctx);
    backdrop(ctx, p.baseStyle, this.t, 0.78);
    heading(ctx, 'SPIND', `${p.name} · Grundstil ${STYLES[p.baseStyle].name}`);
    this.drawStats(ctx);
    this.drawRanks(ctx);
    drawFighterIdle(ctx, playerLook(p), STYLES[p.baseStyle].stance, 568, 640, this.t, 1.15, 1);
    this.drawList(ctx);
    if (!this.learnedSubs().length) {
      text(ctx, 'Submissions lernst du im No-Gi Lab, im Dojo Mori und in der Ringerhalle.', VIEW_W - 30, 100, 14, '#bdbdbd', 'right', UI_FONT, false);
    }
    footer(ctx, '↑/↓ wählen · ←/→ ändern · Enter umschalten / öffnen · Esc zurück');
  }
}

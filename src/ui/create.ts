import { LessonScreen } from './lesson';
import type { KeyboardInput } from '../core/input';
import { createProfile, defaultAppearance } from '../progress/profile';
import type { Appearance, FighterProfile } from '../progress/types';
import { glow } from '../render/gyms/common';
import { text } from '../render/hud';
import { STYLES, STYLE_ORDER } from '../sim/styles';
import type { BottomGarment, GymStyleId, TopGarment } from '../sim/types';
import type { Enter, GameContext } from './context';
import type { Screen } from './screens';
import {
  ACCENT, UI_FONT, appearanceLook, backdrop, button, drawFighterIdle, footer, heading, inRect, panel, wrap, type Rect,
} from './widgets';

export type CreateStep = 'name' | 'style' | 'body' | 'skin' | 'hair' | 'top' | 'bottom' | 'colors';
const STEPS: CreateStep[] = ['name', 'style', 'body', 'skin', 'hair', 'top', 'bottom', 'colors'];
const STEP_LABEL: Record<CreateStep, string> = {
  name: 'Name', style: 'Grundstil', body: 'Körper', skin: 'Hautton', hair: 'Haare', top: 'Oberteil', bottom: 'Unterteil', colors: 'Farben',
};

export const NAME_MAX = 14;
const NAME_CHAR = /^[\p{L}\p{N} .'-]$/u;
const SKINS = ['#f3d2b8', '#e8b996', '#e2b28c', '#d9a07a', '#c68e63', '#b07a4f', '#8d5a35', '#6a4026', '#4a2c1a'];
const HAIRS = ['#111111', '#2b1d12', '#4a2f18', '#7a4f26', '#a8742f', '#d8b56a', '#a33b1f', '#c9c9c9'];
const TOPS: [TopGarment, string][] = [['rashguard', 'Rashguard'], ['compression', 'Kompressionsshirt'], ['tee', 'Enges Shirt'], ['singlet', 'Ringertrikot']];
const BOTTOMS: [BottomGarment, string][] = [['shorts', 'Shorts'], ['spats', 'Spats'], ['longPants', 'Lange enge Hose'], ['singlet', 'Trikot']];
const COLORS = ['#b71c1c', '#e53935', '#ef6c00', '#fbc02d', '#2e7d32', '#00897b', '#00a5b8', '#1565c0', '#283593', '#6a1b9a', '#d81b60',
  '#f4f4f0', '#9e9e9e', '#37474f', '#1b1b1b'];

export interface Draft {
  name: string;
  style: GymStyleId;
  appearance: Appearance;
}

function cycle<T>(list: T[], cur: T, d: number): T {
  const i = list.indexOf(cur);
  return list[i < 0 ? (d > 0 ? 0 : list.length - 1) : wrap(i, d, list.length)];
}

/** Kämpfer anlegen: Name per Tastatur, dann Grundstil und Aussehen, immer mit Vorschau.
 *  Mit `edit` nur das Aussehen eines vorhandenen Kämpfers ändern (Spind). */
export class CreateScreen implements Screen {
  readonly name = 'create';
  readonly draft: Draft;
  private readonly steps: CreateStep[];
  private stepIndex = 0;
  private row = 0;
  private t = 0;
  private warn = 0;

  constructor(private ctx: GameContext, private slot: number, private enter: Enter, private back: () => Screen,
    private edit?: FighterProfile) {
    this.steps = edit ? STEPS.slice(STEPS.indexOf('skin')) : STEPS;
    this.draft = edit
      ? { name: edit.name, style: edit.baseStyle, appearance: { ...edit.appearance } }
      : { name: '', style: 'boxing', appearance: defaultAppearance('boxing') };
  }

  /** Aussehen eines vorhandenen Kämpfers ändern; Fertig speichert und kehrt zurück, Abbrechen verwirft. */
  static editAppearance(ctx: GameContext, p: FighterProfile, back: () => Screen): CreateScreen {
    return new CreateScreen(ctx, ctx.active ?? 0, () => back(), back, p);
  }

  get step(): CreateStep {
    return this.steps[this.stepIndex];
  }

  private change(d: number): void {
    const a = this.draft.appearance;
    switch (this.step) {
      case 'style':
        this.draft.style = cycle(STYLE_ORDER, this.draft.style, d);
        // neues Aussehen zum Stil, der Körper bleibt
        this.draft.appearance = { ...defaultAppearance(this.draft.style), body: a.body };
        break;
      case 'body':
        a.body = a.body === 'f' ? 'm' : 'f';
        break;
      case 'skin':
        a.skin = cycle(SKINS, a.skin, d);
        break;
      case 'hair':
        a.hair = cycle(HAIRS, a.hair, d);
        break;
      case 'top':
        a.top = cycle(TOPS.map((x) => x[0]), a.top, d);
        break;
      case 'bottom':
        a.bottom = cycle(BOTTOMS.map((x) => x[0]), a.bottom, d);
        break;
      case 'colors':
        if (this.row === 0) a.topColor = cycle(COLORS, a.topColor, d);
        else a.bottomColor = cycle(COLORS, a.bottomColor, d);
        a.accent = a.bottomColor === a.topColor ? defaultAppearance(this.draft.style).accent : a.bottomColor;
        break;
      default:
        break;
    }
  }

  private next(): Screen | null {
    if (this.step === 'name') {
      const n = this.draft.name.trim();
      if (!n) {
        this.warn = 120;
        return null;
      }
      this.draft.name = n;
    }
    if (this.stepIndex < this.steps.length - 1) {
      this.stepIndex++;
      this.row = 0;
      return null;
    }
    return this.finish();
  }

  private previous(): Screen | null {
    if (this.stepIndex === 0) return this.back();
    this.stepIndex--;
    return null;
  }

  private finish(): Screen {
    if (this.edit) {
      this.edit.appearance = { ...this.draft.appearance };
      void this.ctx.save();
      return this.back();
    }
    const id = `f${Date.now().toString(36)}${this.slot}`;
    const p = createProfile(this.draft.name, this.draft.style, { ...this.draft.appearance }, id);
    this.ctx.slots[this.slot] = p;
    this.ctx.active = this.slot;
    void this.ctx.save();
    // Neu angelegt: erst der erste Abend im eigenen Gym, danach der erste Morgen.
    return LessonScreen.forProfile(p, () => this.enter(this.ctx));
  }

  private typeName(s: string): void {
    for (const ch of s) {
      if (ch === '\b') this.draft.name = this.draft.name.slice(0, -1);
      else if (NAME_CHAR.test(ch) && this.draft.name.length < NAME_MAX && !(ch === ' ' && this.draft.name.length === 0)) this.draft.name += ch;
    }
  }

  tick(input: KeyboardInput): Screen | null {
    this.t++;
    if (this.warn > 0) this.warn--;
    const keys = input.consumeKeys();
    const typed = input.consumeText();
    input.sample();
    if (this.step === 'name') {
      this.typeName(typed);
      if (keys.has('Enter')) return this.next();
      if (keys.has('Escape')) return this.previous();
      return null;
    }
    if (keys.has('ArrowLeft')) this.change(-1);
    if (keys.has('ArrowRight')) this.change(1);
    if (this.step === 'colors' && (keys.has('ArrowUp') || keys.has('ArrowDown'))) this.row = 1 - this.row;
    if (keys.has('Enter') || keys.has('Space') || keys.has('KeyJ')) return this.next();
    if (keys.has('Escape') || keys.has('Backspace')) return this.previous();
    return null;
  }

  // ---------------------------------------------------------------- Maus

  private arrows(row = 0): [Rect, Rect] {
    const y = 300 + row * 120;
    return [{ x: 440, y, w: 60, h: 70 }, { x: 800, y, w: 60, h: 70 }];
  }

  private nav(): [Rect, Rect] {
    return [{ x: 440, y: 590, w: 190, h: 56 }, { x: 670, y: 590, w: 190, h: 56 }];
  }

  click(x: number, y: number): Screen | null {
    const [back, fwd] = this.nav();
    if (inRect(fwd, x, y)) return this.next();
    if (inRect(back, x, y)) return this.previous();
    if (this.step === 'name') return null;
    const rows = this.step === 'colors' ? 2 : 1;
    for (let r = 0; r < rows; r++) {
      const [l, rt] = this.arrows(r);
      if (inRect(l, x, y) || inRect(rt, x, y)) {
        this.row = r;
        this.change(inRect(l, x, y) ? -1 : 1);
      }
    }
    return null;
  }

  // ---------------------------------------------------------------- Zeichnen

  private value(step: CreateStep): string {
    const a = this.draft.appearance;
    switch (step) {
      case 'name': return this.draft.name || '–';
      case 'style': return STYLES[this.draft.style].name;
      case 'body': return a.body === 'f' ? 'Kämpferin' : 'Kämpfer';
      case 'skin': return `Ton ${Math.max(1, SKINS.indexOf(a.skin) + 1)}`;
      case 'hair': return `Farbe ${Math.max(1, HAIRS.indexOf(a.hair) + 1)}`;
      case 'top': return TOPS.find((x) => x[0] === a.top)?.[1] ?? a.top;
      case 'bottom': return BOTTOMS.find((x) => x[0] === a.bottom)?.[1] ?? a.bottom;
      case 'colors': return '';
    }
  }

  private picker(ctx: CanvasRenderingContext2D, label: string, row: number, active: boolean, swatch?: string): void {
    const [l, r] = this.arrows(row);
    const box = { x: l.x + l.w + 10, y: l.y, w: r.x - l.x - l.w - 20, h: l.h };
    panel(ctx, box, active);
    if (swatch) {
      ctx.fillStyle = swatch;
      ctx.fillRect(box.x + 16, box.y + 14, 42, 42);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.strokeRect(box.x + 16, box.y + 14, 42, 42);
    }
    text(ctx, label, box.x + box.w / 2 + (swatch ? 24 : 0), box.y + box.h / 2 + 2, 28, '#ffffff');
    button(ctx, '◀', l, false, 28);
    button(ctx, '▶', r, false, 28);
  }

  draw(ctx: CanvasRenderingContext2D): void {
    backdrop(ctx, this.draft.style, this.t, 0.8);
    if (this.edit) heading(ctx, 'AUSSEHEN ÄNDERN', `${this.edit.name} · barfuß, ohne Handschuhe, enge Kleidung`);
    else heading(ctx, 'NEUER KÄMPFER', `Platz ${this.slot + 1} · barfuß, ohne Handschuhe, enge Kleidung`);

    // Schrittliste links
    this.steps.forEach((s, i) => {
      const r = { x: 70, y: 160 + i * 62, w: 320, h: 52 };
      const cur = i === this.stepIndex;
      panel(ctx, r, cur, 0.7);
      text(ctx, `${i + 1}. ${STEP_LABEL[s]}`, r.x + 16, r.y + r.h / 2 + 1, 22, cur ? '#ffffff' : i < this.stepIndex ? '#bdbdbd' : '#757575', 'left');
      if (i < this.stepIndex && s !== 'colors') text(ctx, this.value(s), r.x + r.w - 14, r.y + r.h / 2 + 1, 16, '#9e9e9e', 'right', UI_FONT, false);
    });

    // Eingabe in der Mitte
    panel(ctx, { x: 420, y: 180, w: 460, h: 486 }, false, 0.6);
    text(ctx, STEP_LABEL[this.step].toUpperCase(), 650, 230, 40, ACCENT);
    if (this.step === 'name') {
      const box = { x: 440, y: 300, w: 420, h: 76 };
      panel(ctx, box, true);
      const cursor = Math.floor(this.t / 30) % 2 === 0 ? '|' : ' ';
      text(ctx, `${this.draft.name}${cursor}`, box.x + 20, box.y + box.h / 2 + 2, 36, '#ffffff', 'left');
      text(ctx, 'Tippe deinen Namen, Enter bestätigt', 650, 410, 18, '#bdbdbd', 'center', UI_FONT, false);
      if (this.warn > 0) text(ctx, 'Bitte gib einen Namen ein.', 650, 450, 24, '#ef9a9a', 'center', UI_FONT, false);
    } else if (this.step === 'colors') {
      const a = this.draft.appearance;
      this.picker(ctx, 'Farbe 1', 0, this.row === 0, a.topColor);
      this.picker(ctx, 'Farbe 2', 1, this.row === 1, a.bottomColor);
      text(ctx, '↑/↓ wechselt zwischen den Farben', 650, 530, 18, '#bdbdbd', 'center', UI_FONT, false);
    } else {
      const swatch = this.step === 'skin' ? this.draft.appearance.skin : this.step === 'hair' ? this.draft.appearance.hair : undefined;
      this.picker(ctx, this.value(this.step), 0, true, swatch);
      if (this.step === 'style') {
        text(ctx, STYLES[this.draft.style].description, 650, 410, 17, '#e0e0e0', 'center', UI_FONT, false);
        text(ctx, 'Bestimmt Grundhaltung, Startwerte und erste Techniken.', 650, 440, 17, '#9e9e9e', 'center', UI_FONT, false);
      }
      if (this.step === 'body') text(ctx, 'Nur das Aussehen, die Werte bleiben gleich.', 650, 410, 17, '#9e9e9e', 'center', UI_FONT, false);
    }
    const [back, fwd] = this.nav();
    button(ctx, this.stepIndex === 0 ? 'ABBRECHEN' : 'ZURÜCK', back, false, 24);
    button(ctx, this.stepIndex === this.steps.length - 1 ? 'FERTIG' : 'WEITER', fwd, true, 24);

    // Vorschau rechts
    glow(ctx, 1060, 560, 220, '255, 230, 190', 0.16);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(1060, 604, 110, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    drawFighterIdle(ctx, appearanceLook(this.draft.appearance), STYLES[this.draft.style].stance, 1050, 600, this.t, 1.45);
    text(ctx, (this.draft.name || 'DEIN KÄMPFER').toUpperCase(), 1060, 210, 32, '#ffffff');
    footer(ctx, this.step === 'name' ? 'Enter weiter · Esc zurück' : '←/→ ändern · Enter weiter · Esc zurück');
  }
}

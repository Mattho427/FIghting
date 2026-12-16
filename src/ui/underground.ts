import { hardTraining } from '../career/injury';
import type { KeyboardInput } from '../core/input';
import { ENERGY_COST, spendEnergy } from '../career/week';
import { buildStyle } from '../progress/profile';
import { VIEW_H, VIEW_W, drawArena } from '../render/arena';
import { text } from '../render/hud';
import { scaleStyle } from '../sim/scale';
import { FIGHT_STYLES, STYLES } from '../sim/styles';
import type { StyleDef, StyleId } from '../sim/types';
import { activeProfile, type GameContext } from './context';
import { FightScreen, statLines, styleLook, type Screen } from './screens';
import { ACCENT, UI_FONT, playerLook, button, drawFighterIdle, footer, heading, inRect, panel, wrap, type Rect } from './widgets';

/** Gegnerstärke: Anteil der Stilwerte. */
export const STRENGTHS: [string, number][] = [['Neuling', 0.55], ['Amateur', 0.7], ['Profi', 0.85], ['Meister', 1]];

/** Trainingskampf: Gegner-Stil und Stärke wählen, dann ein Kampf mit dem eigenen Kämpfer – kostet Energie, kein Fortschritt. */
export class UndergroundScreen implements Screen {
  readonly name = 'underground';
  private styleIndex = 0;
  private strengthIndex = 0;
  private row = 0;
  private t = 0;

  constructor(private ctx: GameContext, private back: () => Screen) {}

  get opponent(): StyleId {
    return FIGHT_STYLES[this.styleIndex];
  }

  get strength(): string {
    return STRENGTHS[this.strengthIndex][0];
  }

  private opponentStyle(): StyleDef {
    return scaleStyle(STYLES[this.opponent], STRENGTHS[this.strengthIndex][1]);
  }

  private start(): Screen {
    const p = activeProfile(this.ctx);
    spendEnergy(p.career, ENERGY_COST.trainingFight);
    hardTraining(p.career);
    void this.ctx.save();
    return new FightScreen({
      p1: buildStyle(p),
      p2: this.opponentStyle(),
      seed: (Date.now() & 0xffff) + 1,
      names: ['DU', this.strength.toUpperCase()],
      callNames: [p.name.toUpperCase(), `DER ${this.strength.toUpperCase()}`],
      mode: 'underground',
      onEnd: () => this.back(),
    });
  }

  private change(row: number, d: number): void {
    if (row === 0) this.styleIndex = wrap(this.styleIndex, d, FIGHT_STYLES.length);
    else this.strengthIndex = wrap(this.strengthIndex, d, STRENGTHS.length);
  }

  tick(input: KeyboardInput): Screen | null {
    this.t++;
    const keys = input.consumeKeys();
    input.consumeText();
    input.sample();
    if (keys.has('ArrowUp') || keys.has('ArrowDown')) this.row = 1 - this.row;
    if (keys.has('ArrowLeft')) this.change(this.row, -1);
    if (keys.has('ArrowRight')) this.change(this.row, 1);
    if (keys.has('Enter') || keys.has('Space') || keys.has('KeyJ')) return this.start();
    if (keys.has('Escape')) return this.back();
    return null;
  }

  // ---------------------------------------------------------------- Maus

  private arrows(row: number): [Rect, Rect] {
    const y = 168 + row * 130;
    return [{ x: 420, y, w: 56, h: 64 }, { x: 804, y, w: 56, h: 64 }];
  }

  private fightButton(): Rect {
    return { x: VIEW_W / 2 - 130, y: 590, w: 260, h: 60 };
  }

  click(x: number, y: number): Screen | null {
    if (inRect(this.fightButton(), x, y)) return this.start();
    for (let r = 0; r < 2; r++) {
      const [l, rt] = this.arrows(r);
      if (inRect(l, x, y) || inRect(rt, x, y)) {
        this.row = r;
        this.change(r, inRect(l, x, y) ? -1 : 1);
      }
    }
    return null;
  }

  // ---------------------------------------------------------------- Zeichnen

  private picker(ctx: CanvasRenderingContext2D, row: number, label: string, value: string): void {
    const [l, r] = this.arrows(row);
    const box = { x: l.x + l.w + 10, y: l.y, w: r.x - l.x - l.w - 20, h: l.h };
    const sel = this.row === row;
    text(ctx, label, VIEW_W / 2, l.y - 16, 16, sel ? ACCENT : '#9e9e9e', 'center', UI_FONT, false);
    panel(ctx, box, sel);
    text(ctx, value, box.x + box.w / 2, box.y + box.h / 2 + 2, 30, '#ffffff');
    button(ctx, '◀', l, false, 26);
    button(ctx, '▶', r, false, 26);
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const p = activeProfile(this.ctx);
    const me = buildStyle(p);
    const opp = this.opponentStyle();
    drawArena(ctx, this.t, 0.4);
    ctx.fillStyle = 'rgba(8,6,10,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    heading(ctx, 'TRAININGSKAMPF', 'Dein Kämpfer gegen jeden Stil · kostet 20 Energie, kein Fortschritt');

    // Kämpfer links, Gegner rechts
    drawFighterIdle(ctx, playerLook(p), STYLES[p.baseStyle].stance, 210, 600, this.t, 1.25, 1);
    text(ctx, p.name.toUpperCase(), 210, 236, 30, '#ffffff');
    text(ctx, `Grundstil ${STYLES[p.baseStyle].name}`, 210, 268, 16, '#bdbdbd', 'center', UI_FONT, false);
    const alt = opp.id === p.baseStyle;
    drawFighterIdle(ctx, styleLook(opp, alt), opp.stance, 1070, 600, this.t + 40, 1.25, -1);
    text(ctx, opp.name.toUpperCase(), 1070, 236, 30, '#ffffff');
    text(ctx, `${this.strength} · ${Math.round(STRENGTHS[this.strengthIndex][1] * 100)} % der Werte`, 1070, 268, 16, '#bdbdbd', 'center', UI_FONT, false);

    // Auswahl in der Mitte
    this.picker(ctx, 0, 'GEGNER-STIL', STYLES[this.opponent].name);
    text(ctx, STYLES[this.opponent].description, VIEW_W / 2, 250, 14, '#e0e0e0', 'center', UI_FONT, false);
    this.picker(ctx, 1, 'GEGNERSTÄRKE', this.strength);

    // Vergleich der Werte
    const box = { x: 420, y: 384, w: 440, h: 192 };
    panel(ctx, box, false, 0.8);
    text(ctx, 'DU', box.x + 150, box.y + 20, 14, '#a5d6a7', 'center', UI_FONT, false);
    text(ctx, 'GEGNER', box.x + 330, box.y + 20, 14, '#ef9a9a', 'center', UI_FONT, false);
    const mine = statLines(me);
    statLines(opp).forEach(([label, v], i) => {
      const y = box.y + 44 + i * 29;
      const w = 150;
      text(ctx, label, box.x + 14, y + 5, 14, '#bdbdbd', 'left', UI_FONT, false);
      ctx.fillStyle = '#2a2326';
      ctx.fillRect(box.x + 90, y, w, 10);
      ctx.fillRect(box.x + 270, y, w, 10);
      ctx.fillStyle = '#66bb6a';
      ctx.fillRect(box.x + 90, y, (w * mine[i][1]) / 100, 10);
      ctx.fillStyle = '#e57373';
      ctx.fillRect(box.x + 270, y, (w * v) / 100, 10);
    });
    button(ctx, 'KÄMPFEN', this.fightButton(), true, 30);
    footer(ctx, '↑/↓ Zeile · ←/→ ändern · Enter kämpfen · Esc zurück');
  }
}

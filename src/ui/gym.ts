import type { KeyboardInput } from '../core/input';
import { DRILL_INFO } from '../drills/info';
import type { DrillId } from '../drills/types';
import { GYMS } from '../gyms/data';
import { STAT_LABELS } from '../progress/labels';
import { train, type TrainResult } from '../career/week';
import { MAX_RANK, RANK_XP, canQuickTrain, rankName, statCap, trainedStats, visitGym, type StatKey } from '../progress/training';
import { VIEW_H, VIEW_W } from '../render/arena';
import { drawGymScene } from '../render/gyms';
import { text } from '../render/hud';
import { POSES } from '../render/poses';
import { solvePose } from '../render/skeleton';
import { drawFigure } from '../render/figure';
import { TRAINER_LOOKS } from '../render/trainers';
import { STYLES } from '../sim/styles';
import type { StyleId } from '../sim/types';
import { activeProfile, type GameContext } from './context';
import { DrillScreen } from './drill';
import { tiredNote } from './session';
import { FightScreen, type Screen } from './screens';
import { sparringSetup } from './sparring';
import { ACCENT, UI_FONT, appearanceLook, drawFighterIdle, footer, inRect, panel, pick, speech, wrap, wrapText, type Rect } from './widgets';

export type GymMode = 'menu' | 'quick' | 'quickResult';
const ITEMS = 5;

/** Im Gym: Trainer begrüßt, Rang und EP, Menü mit zwei Übungen, Sparring, Schnelltraining. */
export class GymScreen implements Screen {
  readonly name = 'gym';
  private index = 0;
  private focusIndex = 0;
  private t = 0;
  private line: string;
  private quick: TrainResult | null = null;
  private _mode: GymMode = 'menu';

  constructor(private ctx: GameContext, readonly gym: StyleId, private back: () => Screen) {
    const p = activeProfile(ctx);
    const first = (p.ranks[gym]?.rank ?? 0) < 1;
    const learned = visitGym(p, gym);
    const lines = GYMS[gym].trainer.lines;
    this.line = pick(lines.greet);
    if (first) {
      void ctx.save();
      if (learned.length) this.line = `${this.line} Heute lernst du: ${learned.filter((t) => t.slot !== 'sub').slice(0, 4).map((t) => t.name).join(', ')}.`;
    }
  }

  get mode(): GymMode {
    return this._mode;
  }

  private get focusList(): StatKey[] {
    return trainedStats(this.gym);
  }

  private itemRect(i: number): Rect {
    return { x: 60, y: 200 + i * 76, w: 420, h: 62 };
  }

  private label(i: number): string {
    const d = GYMS[this.gym].drills;
    return [`Übung 1: ${DRILL_INFO[d[0]].name}`, `Übung 2: ${DRILL_INFO[d[1]].name}`, 'Sparring', 'Schnelltraining', 'Zurück'][i];
  }

  private locked(i: number): boolean {
    return i === 3 && !canQuickTrain(activeProfile(this.ctx), this.gym);
  }

  private drill(id: DrillId): Screen {
    const here = () => new GymScreen(this.ctx, this.gym, this.back);
    return new DrillScreen(this.ctx, this.gym, id, here);
  }

  private choose(i: number): Screen | null {
    const lines = GYMS[this.gym].trainer.lines;
    if (i === 0 || i === 1) return this.drill(GYMS[this.gym].drills[i]);
    if (i === 2) return new FightScreen(sparringSetup(this.ctx, this.gym, () => new GymScreen(this.ctx, this.gym, this.back)));
    if (i === 3) {
      if (this.locked(3)) {
        this.line = `${pick(lines.locked)} (Schnelltraining erst wieder nach einer Übung oder einem Sparring.)`;
        return null;
      }
      this._mode = 'quick';
      this.focusIndex = 0;
      this.line = 'Worauf legst du heute den Schwerpunkt?';
      return null;
    }
    return this.back();
  }

  private runQuick(): void {
    const p = activeProfile(this.ctx);
    const focus = this.focusList[this.focusIndex];
    this.quick = train(p, this.gym, 'quick', 1, focus);
    void this.ctx.save();
    this.line = pick(GYMS[this.gym].trainer.lines.quick);
    this._mode = 'quickResult';
  }

  tick(input: KeyboardInput): Screen | null {
    this.t++;
    const keys = input.consumeKeys();
    input.consumeText();
    input.sample();
    const ok = keys.has('Enter') || keys.has('Space') || keys.has('KeyJ');
    if (this._mode === 'quickResult') {
      if (ok || keys.has('Escape')) this._mode = 'menu';
      return null;
    }
    if (this._mode === 'quick') {
      const n = this.focusList.length;
      if (keys.has('ArrowUp')) this.focusIndex = wrap(this.focusIndex, -1, n);
      if (keys.has('ArrowDown')) this.focusIndex = wrap(this.focusIndex, 1, n);
      if (ok) this.runQuick();
      if (keys.has('Escape')) this._mode = 'menu';
      return null;
    }
    if (keys.has('ArrowUp')) this.index = wrap(this.index, -1, ITEMS);
    if (keys.has('ArrowDown')) this.index = wrap(this.index, 1, ITEMS);
    if (ok) return this.choose(this.index);
    if (keys.has('Escape')) return this.back();
    return null;
  }

  click(x: number, y: number): Screen | null {
    if (this._mode === 'quickResult') {
      this._mode = 'menu';
      return null;
    }
    const n = this._mode === 'quick' ? this.focusList.length : ITEMS;
    for (let i = 0; i < n; i++) {
      if (!inRect(this.itemRect(i), x, y)) continue;
      if (this._mode === 'quick') {
        if (this.focusIndex === i) this.runQuick();
        else this.focusIndex = i;
        return null;
      }
      if (this.index === i) return this.choose(i);
      this.index = i;
    }
    return null;
  }

  private drawRank(ctx: CanvasRenderingContext2D): void {
    const p = activeProfile(this.ctx);
    const prog = p.ranks[this.gym] ?? { rank: 0, xp: 0 };
    const r = { x: VIEW_W - 420, y: 24, w: 380, h: 84 };
    panel(ctx, r, false, 0.8);
    text(ctx, rankName(this.gym, prog.rank).toUpperCase(), r.x + 18, r.y + 28, 26, '#ffffff', 'left');
    text(ctx, `Rang ${prog.rank} von ${MAX_RANK}`, r.x + r.w - 18, r.y + 28, 16, '#bdbdbd', 'right', UI_FONT, false);
    const lo = RANK_XP[prog.rank] ?? 0;
    const hi = RANK_XP[prog.rank + 1];
    const k = hi === undefined ? 1 : Math.max(0, Math.min(1, (prog.xp - lo) / (hi - lo)));
    ctx.fillStyle = '#2a2326';
    ctx.fillRect(r.x + 18, r.y + 50, r.w - 36, 14);
    ctx.fillStyle = GYMS[this.gym].sign.color;
    ctx.fillRect(r.x + 18, r.y + 50, (r.w - 36) * k, 14);
    text(ctx, hi === undefined ? `${Math.round(prog.xp)} EP · höchster Rang` : `${Math.round(prog.xp)} / ${hi} EP`, r.x + r.w / 2, r.y + 75, 13, '#e0e0e0', 'center', UI_FONT, false);
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const g = GYMS[this.gym];
    const p = activeProfile(this.ctx);
    drawGymScene(ctx, this.gym, this.t);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Kämpfer und Trainer
    drawFighterIdle(ctx, appearanceLook(p.appearance), STYLES[p.baseStyle].stance, 640, 640, this.t, 1, 1);
    const tLook = TRAINER_LOOKS[this.gym];
    const hasPads = tLook.accessories?.some((a) => a === 'pads' || a === 'thaiPads');
    const tPose = hasPads ? POSES.block : POSES[STYLES[this.gym].stance];
    const bob = Math.sin(this.t / 25) * 1.5;
    drawFigure(ctx, solvePose({ ...tPose, y: tPose.y + bob }, 900, 640, -1), tLook);
    speech(ctx, this.line, 900, 440);

    text(ctx, g.name.toUpperCase(), 60, 62, 46, g.sign.color, 'left');
    text(ctx, `Trainer: ${g.trainer.name}`, 60, 104, 20, '#ffffff', 'left', UI_FONT);
    this.drawRank(ctx);

    if (this._mode === 'menu') {
      for (let i = 0; i < ITEMS; i++) {
        const r = this.itemRect(i);
        const sel = i === this.index;
        panel(ctx, r, sel, 0.82);
        const locked = this.locked(i);
        text(ctx, this.label(i), r.x + 18, r.y + r.h / 2 + 1, 24, locked ? '#757575' : sel ? '#ffffff' : '#cfcfcf', 'left');
        if (locked) text(ctx, 'GESPERRT', r.x + r.w - 14, r.y + r.h / 2 + 1, 14, '#9e9e9e', 'right', UI_FONT, false);
      }
      if (this.index < 2) {
        const info = DRILL_INFO[g.drills[this.index]];
        const lines = wrapText(ctx, info.howto, 480, `15px ${UI_FONT}`).slice(0, 3);
        panel(ctx, { x: 60, y: 584, w: 520, h: 22 + lines.length * 20 }, false, 0.75);
        lines.forEach((l, k) => text(ctx, l, 76, 596 + k * 20, 15, '#e0e0e0', 'left', UI_FONT, false));
      }
    } else if (this._mode === 'quick') {
      text(ctx, 'SCHWERPUNKT WÄHLEN', 60, 170, 24, ACCENT, 'left');
      this.focusList.forEach((k, i) => {
        const r = this.itemRect(i);
        const sel = i === this.focusIndex;
        panel(ctx, { ...r, h: 56 }, sel, 0.82);
        text(ctx, STAT_LABELS[k], r.x + 18, r.y + 29, 24, sel ? '#ffffff' : '#cfcfcf', 'left');
        text(ctx, `${Math.round(p.stats[k])} / Decke ${Math.round(statCap(p, k))}`, r.x + r.w - 16, r.y + 29, 15, '#bdbdbd', 'right', UI_FONT, false);
      });
    } else if (this.quick) {
      const r = { x: 60, y: 200, w: 420, h: 220 };
      panel(ctx, r, true, 0.88);
      text(ctx, 'SCHNELLTRAINING', r.x + r.w / 2, r.y + 34, 28, '#ffffff');
      const gains = Object.entries(this.quick.gains) as [StatKey, number][];
      if (!gains.length) text(ctx, 'Diesmal kein Zuwachs – du bist an der Decke.', r.x + r.w / 2, r.y + 90, 16, '#e0e0e0', 'center', UI_FONT, false);
      gains.forEach(([k, v], i) => text(ctx, `${STAT_LABELS[k]} +${v.toFixed(1)}`, r.x + r.w / 2, r.y + 84 + i * 30, 24, '#a5d6a7'));
      text(ctx, `+${this.quick.xp} EP`, r.x + r.w / 2, r.y + 150, 26, '#ffeb3b');
      const tired = tiredNote(this.quick);
      if (tired) text(ctx, tired, r.x + r.w / 2, r.y + 174, 14, '#ffb74d', 'center', UI_FONT, false);
      text(ctx, 'Enter weiter', r.x + r.w / 2, r.y + 194, 16, '#bdbdbd', 'center', UI_FONT, false);
    }
    footer(ctx, this._mode === 'menu' ? '↑/↓ wählen · Enter los · Esc zurück in die Stadt' : '↑/↓ wählen · Enter bestätigen · Esc zurück');
  }
}

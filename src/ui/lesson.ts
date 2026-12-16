import type { ControlMode } from '../core/pad';
import type { KeyboardInput } from '../core/input';
import { renderAlpha } from '../core/loop';
import { Lesson } from '../drills/lesson';
import { GYMS } from '../gyms/data';
import { buildStyle, createProfile, defaultAppearance } from '../progress/profile';
import type { FighterProfile } from '../progress/types';
import { Animator, drawTurned } from '../render/animator';
import { VIEW_H, VIEW_W, drawShadow } from '../render/arena';
import { drawFigure, type FigureLook } from '../render/figure';
import { drawGymScene } from '../render/gyms';
import { text } from '../render/hud';
import { FigureHistory } from '../render/motion/blend';
import { solvePose } from '../render/skeleton';
import { TRAINER_LOOKS } from '../render/trainers';
import { STYLES } from '../sim/styles';
import type { GymStyleId } from '../sim/types';
import type { Screen } from './screens';
import { ACCENT, UI_FONT, footer, panel, playerLook, speech } from './widgets';

/** Nach dem Ende so lange warten, bevor Enter weitergeht (damit man den Abschluss sieht). */
const DONE_WAIT = 30;

/** Der erste Abend im Gym: der Trainer zeigt die Grundlagen, Schritt für Schritt. Esc überspringt. */
export class LessonScreen implements Screen {
  readonly name = 'lesson';
  readonly lesson: Lesson;
  private anim = new Animator();
  private history = new FigureHistory();
  private t = 0;
  private doneT = 0;
  private flash = 0;
  private lastIndex = 0;
  private readonly partnerLook: FigureLook;

  constructor(readonly gym: GymStyleId, private readonly look: FigureLook, player: FighterProfile, private next: () => Screen,
    seed = (Date.now() & 0xffff) + 1) {
    this.lesson = new Lesson(buildStyle(player), STYLES[gym], seed, GYMS[gym].trainer.lines);
    this.partnerLook = TRAINER_LOOKS[gym];
    this.history.push(this.anim.update(this.lesson.match), this.lesson.match.tick);
  }

  /** Für einen frisch angelegten Kämpfer: in seinem eigenen Gym. */
  static forProfile(p: FighterProfile, next: () => Screen, seed?: number): LessonScreen {
    return new LessonScreen(p.baseStyle, playerLook(p), p, next, seed);
  }

  /** Aus dem Titelbild, ohne eigenen Kämpfer: Kickboxen in der Fight Factory. */
  static guest(next: () => Screen, seed?: number): LessonScreen {
    const p = createProfile('Du', 'kickboxing', defaultAppearance('kickboxing'), 'guest');
    return new LessonScreen('kickboxing', playerLook(p), p, next, seed);
  }

  get controls(): ControlMode {
    return this.lesson.done ? 'menu' : 'action';
  }

  tick(input: KeyboardInput): Screen | null {
    this.t++;
    const keys = input.consumeKeys();
    input.consumeText();
    const intent = input.sample();
    if (keys.has('Escape')) return this.next();
    const l = this.lesson;
    if (!l.done) {
      l.step(intent);
      if (l.index !== this.lastIndex || l.between) this.flash = Math.min(1, this.flash + 0.1);
      else this.flash = Math.max(0, this.flash - 0.05);
      this.lastIndex = l.index;
    } else this.doneT++;
    this.history.push(this.anim.update(l.match), l.match.tick);
    if (l.done && this.doneT > DONE_WAIT && (keys.has('Enter') || keys.has('Space') || keys.has('KeyJ'))) return this.next();
    return null;
  }

  click(): Screen | null {
    return this.lesson.done && this.doneT > DONE_WAIT ? this.next() : null;
  }

  private trainerHead(): { x: number; y: number } | null {
    const f = this.history.latest.find((g) => g.side === 1);
    if (!f) return null;
    const j = solvePose(f.pose, f.ax, f.ay, f.mirror);
    return { x: j.head.x, y: j.head.y - 16 };
  }

  private drawMatch(ctx: CanvasRenderingContext2D): void {
    const m = this.lesson.match;
    drawGymScene(ctx, this.gym, this.t);
    const figures = this.history.at(renderAlpha());
    const seen = new Set<number>();
    for (const f of figures) {
      if (seen.has(f.side)) continue;
      seen.add(f.side);
      drawShadow(ctx, f.ax + f.pose.x * f.mirror, m.phase === 'ground' || m.phase === 'submission' ? 70 : 38);
    }
    for (const f of figures) {
      const look = f.side === 0 ? this.look : this.partnerLook;
      drawTurned(ctx, f, () => drawFigure(ctx, solvePose(f.pose, f.ax, f.ay, f.mirror), { ...look, flash: f.flash }, f.part));
    }
  }

  private drawTask(ctx: CanvasRenderingContext2D): void {
    const l = this.lesson;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, VIEW_W, 58);
    text(ctx, `ERSTER ABEND · ${GYMS[this.gym].trainer.name.toUpperCase()}`, 24, 30, 26, GYMS[this.gym].sign.color, 'left');
    text(ctx, `Schritt ${l.index + 1} von ${l.steps.length}`, VIEW_W - 24, 30, 20, '#ffffff', 'right', UI_FONT, false);
    ctx.fillStyle = '#2a2326';
    ctx.fillRect(0, 56, VIEW_W, 4);
    ctx.fillStyle = ACCENT;
    ctx.fillRect(0, 56, (VIEW_W * (l.index + (l.between ? 1 : 0))) / l.steps.length, 4);

    const task = l.task();
    const r = { x: VIEW_W / 2 - 300, y: 76, w: 600, h: 118 };
    panel(ctx, r, l.between, 0.82);
    text(ctx, task.text, VIEW_W / 2, r.y + 44, 34, l.between ? '#a5d6a7' : '#ffffff');
    text(ctx, task.keys, VIEW_W / 2, r.y + 80, 22, '#ffeb3b', 'center', UI_FONT, false);
    // Fortschritt als Punkte
    const n = l.goal;
    for (let i = 0; i < n; i++) {
      const x = VIEW_W / 2 + (i - (n - 1) / 2) * 26;
      ctx.beginPath();
      ctx.arc(x, r.y + 104, 7, 0, Math.PI * 2);
      ctx.fillStyle = i < l.progress ? '#66bb6a' : 'rgba(255,255,255,0.25)';
      ctx.fill();
    }
    if (this.flash > 0 && l.between) {
      ctx.globalAlpha = this.flash;
      text(ctx, 'GESCHAFFT', VIEW_W / 2, 250, 48, '#66bb6a');
      ctx.globalAlpha = 1;
    }
    footer(ctx, 'Esc überspringen');
  }

  private drawDone(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const r = { x: VIEW_W / 2 - 340, y: 150, w: 680, h: 230 };
    panel(ctx, r, true, 0.92);
    text(ctx, 'ERSTER ABEND GESCHAFFT', VIEW_W / 2, r.y + 62, 44, ACCENT);
    text(ctx, 'Laufen · Blocken · Schlagen · Sprawl · Clinch · Takedown · Aufstehen', VIEW_W / 2, r.y + 112, 20, '#e0e0e0', 'center', UI_FONT, false);
    if (this.doneT > DONE_WAIT) text(ctx, 'Enter weiter', VIEW_W / 2, r.y + 180, 24, '#ffffff', 'center', UI_FONT, false);
    footer(ctx, 'Enter weiter');
  }

  draw(ctx: CanvasRenderingContext2D): void {
    this.drawMatch(ctx);
    const l = this.lesson;
    if (l.done) this.drawDone(ctx);
    else this.drawTask(ctx);
    const head = this.trainerHead();
    if (l.trainerLine && head) speech(ctx, l.trainerLine, head.x, l.done ? Math.max(head.y, 520) : head.y, 19);
  }
}

import type { KeyboardInput } from '../core/input';
import { INTRO_TICKS } from '../drills/base';
import { createDrill } from '../drills/core';
import { DRILL_INFO, callKeys } from '../drills/info';
import type { Drill, DrillCall, DrillId, DrillResult } from '../drills/types';
import { GYMS } from '../gyms/data';
import { STAT_LABELS } from '../progress/labels';
import { buildStyle } from '../progress/profile';
import { applySession, rankName, type SessionResult, type StatKey } from '../progress/training';
import { Animator, type RenderFigure } from '../render/animator';
import { VIEW_H, VIEW_W, drawShadow } from '../render/arena';
import { drawFigure, type FigureLook } from '../render/figure';
import { drawGymScene } from '../render/gyms';
import { text } from '../render/hud';
import { POSES } from '../render/poses';
import { solvePose, withAngles, type Pose } from '../render/skeleton';
import { TRAINER_LOOKS } from '../render/trainers';
import { STYLES } from '../sim/styles';
import type { StyleId } from '../sim/types';
import { activeProfile, type GameContext } from './context';
import type { Screen } from './screens';
import { ACCENT, UI_FONT, appearanceLook, footer, panel, pick, speech, wrapText } from './widgets';

export type DrillPhase = 'run' | 'result' | 'rankUp';

const BELTS: Partial<Record<StyleId, string[]>> = {
  bjj: ['#f5f5f5', '#1e5bc6', '#7b2cbf', '#6d4c41', '#111111'],
  judo: ['#f5f5f5', '#fdd835', '#43a047', '#6d4c41', '#111111'],
  karate: ['#f5f5f5', '#fdd835', '#43a047', '#6d4c41', '#111111'],
};
const EVADE: DrillId[] = ['evade', 'counter', 'counterKick'];

/** Eine Übung als kleines Spiel: echte Simulation, Trainer immer im Bild, am Ende Sterne, EP und Zuwachs. */
export class DrillScreen implements Screen {
  readonly name = 'drill';
  readonly drill: Drill;
  session: SessionResult | null = null;
  result: DrillResult | null = null;
  private _phase: DrillPhase = 'run';
  private anim = new Animator();
  private figures: RenderFigure[] = [];
  private t = 0;
  private phaseT = 0;
  private line = '';
  private trainerX = 1190;
  private readonly playerLook: FigureLook;
  private readonly partnerLook: FigureLook;
  private readonly pads: boolean;

  constructor(private ctx: GameContext, readonly gym: StyleId, id: DrillId, private back: () => Screen,
    seed = (Date.now() & 0xffff) + 1) {
    const p = activeProfile(ctx);
    this.drill = createDrill(id, buildStyle(p), STYLES[gym], seed, GYMS[gym].trainer.lines);
    this.pads = DRILL_INFO[id].pads;
    this.playerLook = appearanceLook(p.appearance);
    const s = STYLES[gym];
    this.partnerLook = this.pads ? TRAINER_LOOKS[gym] : { outfit: s.outfit, colors: s.altColors };
    this.figures = this.anim.update(this.drill.match);
  }

  get phase(): DrillPhase {
    return this._phase;
  }

  private finish(): void {
    const r = this.drill.result();
    this.result = r;
    this.session = applySession(activeProfile(this.ctx), this.gym, 'drill', r.quality);
    void this.ctx.save();
    const lines = GYMS[this.gym].trainer.lines;
    this.line = r.stars >= 3 ? pick(lines.praise) : pick(lines.scold);
    this._phase = 'result';
    this.phaseT = 0;
  }

  tick(input: KeyboardInput): Screen | null {
    this.t++;
    this.phaseT++;
    const keys = input.consumeKeys();
    input.consumeText();
    const intent = input.sample();
    if (this._phase === 'run') {
      if (keys.has('Escape')) return this.back();
      if (!this.drill.done) this.drill.step(intent);
      this.figures = this.anim.update(this.drill.match);
      this.placeTrainer();
      if (this.drill.done) this.finish();
      return null;
    }
    const ok = keys.has('Enter') || keys.has('Space') || keys.has('KeyJ');
    if (this._phase === 'result' && this.phaseT > 30 && ok) {
      if (this.session?.rankUp) {
        this._phase = 'rankUp';
        this.phaseT = 0;
        this.line = pick(GYMS[this.gym].trainer.lines.rankUp);
        return null;
      }
      return this.back();
    }
    if (this._phase === 'rankUp' && this.phaseT > 45 && ok) return this.back();
    return null;
  }

  click(): Screen | null {
    if (this._phase === 'result' && this.phaseT > 30) {
      if (this.session?.rankUp) {
        this._phase = 'rankUp';
        this.phaseT = 0;
        this.line = pick(GYMS[this.gym].trainer.lines.rankUp);
        return null;
      }
      return this.back();
    }
    if (this._phase === 'rankUp' && this.phaseT > 45) return this.back();
    return null;
  }

  /** Trainer am Mattenrand: auf der Seite, die weiter von den beiden Kämpfern weg ist (mit Abstand, damit er nicht springt). */
  private placeTrainer(): void {
    if (this.pads) return;
    const xs = this.drill.match.fighters.map((f) => f.x);
    const lo = Math.min(...xs);
    const hi = Math.max(...xs);
    if (this.trainerX > 640 && hi > 1060) this.trainerX = 90;
    else if (this.trainerX < 640 && lo < 220) this.trainerX = 1190;
  }

  private trainerPose(): Pose {
    const st = POSES[STYLES[this.gym].stance];
    return { ...st, y: st.y + Math.sin(this.t / 25) * 1.5 };
  }

  /** Kopfposition des Trainers (für die Sprechblase). */
  private trainerHead(): { x: number; y: number } {
    if (this.pads) {
      const f = this.figures.find((g) => g.side === 1);
      if (f) {
        const j = solvePose(f.pose, f.ax, f.ay, f.mirror);
        return { x: j.head.x, y: j.head.y - 16 };
      }
    }
    const j = solvePose(this.trainerPose(), this.trainerX, 640, this.trainerX > 640 ? -1 : 1);
    return { x: j.head.x, y: j.head.y - 16 };
  }

  private drawMatch(ctx: CanvasRenderingContext2D): void {
    const m = this.drill.match;
    drawGymScene(ctx, this.gym, this.t);
    if (!this.pads) {
      drawShadow(ctx, this.trainerX, 36);
      drawFigure(ctx, solvePose(this.trainerPose(), this.trainerX, 640, this.trainerX > 640 ? -1 : 1), TRAINER_LOOKS[this.gym]);
    }
    const seen = new Set<number>();
    for (const f of this.figures) {
      if (seen.has(f.side)) continue;
      seen.add(f.side);
      drawShadow(ctx, f.ax + f.pose.x * f.mirror, m.phase === 'ground' || m.phase === 'submission' ? 70 : 38);
    }
    for (const f of this.figures) {
      const look = f.side === 0 ? this.playerLook : this.partnerLook;
      drawFigure(ctx, solvePose(f.pose, f.ax, f.ay, f.mirror), { ...look, flash: f.flash }, f.part);
    }
  }

  private callLabel(c: DrillCall): string {
    if (EVADE.includes(this.drill.id) && c.key === 'block') return c.down ? '↓ DUCKEN' : 'RAUS (WEG VOM TRAINER)';
    return callKeys(c);
  }

  private drawRun(ctx: CanvasRenderingContext2D): void {
    const d = this.drill;
    const info = DRILL_INFO[d.id];
    // Kopfzeile: Name, Treffer, Zeit
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, VIEW_W, 58);
    text(ctx, info.name.toUpperCase(), 24, 30, 28, GYMS[this.gym].sign.color, 'left');
    text(ctx, `Treffer ${d.hits}   Fehler ${d.misses}`, VIEW_W - 24, 30, 20, '#ffffff', 'right', UI_FONT, false);
    ctx.fillStyle = '#2a2326';
    ctx.fillRect(0, 56, VIEW_W, 4);
    ctx.fillStyle = '#9e9e9e';
    ctx.fillRect(0, 56, VIEW_W * Math.min(1, d.tick / d.limit), 4);

    const c = d.call;
    if (c && d.tick <= c.closesAt) {
      const open = d.tick >= c.opensAt;
      const pulse = open ? 1 + 0.08 * Math.sin(this.t / 3) : 1;
      text(ctx, c.text.toUpperCase(), VIEW_W / 2, 140, 64 * pulse, open ? '#ffeb3b' : '#e0e0e0');
      const keys = this.callLabel(c);
      if (keys.replace(/\s/g, '') !== c.text.replace(/[\s!]/g, '').toUpperCase()) text(ctx, keys, VIEW_W / 2, 196, 26, open ? '#ffffff' : '#9e9e9e');
    }
    if (d.tick < INTRO_TICKS + 30) {
      const a = Math.min(1, (INTRO_TICKS + 30 - d.tick) / 20);
      ctx.globalAlpha = a;
      const lines = wrapText(ctx, info.howto, 620, `20px ${UI_FONT}`);
      const r = { x: VIEW_W / 2 - 340, y: 230, w: 680, h: 70 + lines.length * 26 };
      panel(ctx, r, false, 0.88);
      text(ctx, 'SO GEHT’S', VIEW_W / 2, r.y + 30, 26, ACCENT);
      lines.forEach((l, i) => text(ctx, l, VIEW_W / 2, r.y + 64 + i * 26, 20, '#ffffff', 'center', UI_FONT, false));
      ctx.globalAlpha = 1;
    }
    const say = d.trainerLine ?? (c && d.tick <= c.closesAt && d.tick >= c.opensAt ? c.text : null);
    if (say) {
      const h = this.trainerHead();
      speech(ctx, say, h.x, h.y, 19);
    }
    footer(ctx, 'Esc abbrechen (ohne Fortschritt)');
  }

  private drawResult(ctx: CanvasRenderingContext2D): void {
    const r = this.result!;
    const s = this.session!;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const box = { x: 120, y: 90, w: 600, h: 500 };
    panel(ctx, box, true, 0.92);
    text(ctx, 'ÜBUNG BEENDET', box.x + box.w / 2, box.y + 44, 40, '#ffffff');
    for (let i = 0; i < 5; i++) {
      const on = i < r.stars;
      const pop = on ? Math.min(1, Math.max(0, (this.phaseT - i * 8) / 10)) : 1;
      text(ctx, '★', box.x + box.w / 2 + (i - 2) * 70, box.y + 120, 66 * (0.6 + 0.4 * pop), on ? '#ffc107' : '#424242');
    }
    text(ctx, `Treffer ${r.hits} · Fehler ${r.misses}${r.extras ? ` · Gehämmert ${r.extras}` : ''}`, box.x + box.w / 2, box.y + 178, 18, '#e0e0e0', 'center', UI_FONT, false);
    text(ctx, `+${s.xp} EP`, box.x + box.w / 2, box.y + 224, 34, '#ffeb3b');
    const gains = Object.entries(s.gains) as [StatKey, number][];
    if (!gains.length) text(ctx, 'Kein Wertezuwachs – du bist an der Decke dieses Rangs.', box.x + box.w / 2, box.y + 270, 17, '#bdbdbd', 'center', UI_FONT, false);
    gains.forEach(([k, v], i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      text(ctx, `${STAT_LABELS[k]} +${v.toFixed(1)}`, box.x + 150 + col * 300, box.y + 270 + row * 30, 21, '#a5d6a7', 'center', UI_FONT, false);
    });
    const learned = s.learned.map((t) => t.name);
    if (learned.length) {
      text(ctx, 'NEU GELERNT', box.x + box.w / 2, box.y + 390, 22, ACCENT);
      const lines = wrapText(ctx, learned.join(', '), box.w - 60, `18px ${UI_FONT}`).slice(0, 2);
      lines.forEach((l, i) => text(ctx, l, box.x + box.w / 2, box.y + 420 + i * 24, 18, '#ffffff', 'center', UI_FONT, false));
    }
    if (this.phaseT > 30) text(ctx, s.rankUp ? 'Enter … da ist noch was' : 'Enter weiter', box.x + box.w / 2, box.y + box.h - 24, 17, '#bdbdbd', 'center', UI_FONT, false);
    const tPose = POSES[STYLES[this.gym].stance];
    drawFigure(ctx, solvePose(tPose, 980, 640, -1), TRAINER_LOOKS[this.gym]);
    const j = solvePose(tPose, 980, 640, -1);
    speech(ctx, this.line, j.head.x, j.head.y - 16, 20);
  }

  private drawRankUp(ctx: CanvasRenderingContext2D): void {
    const rank = this.session!.rankUp!;
    const g = GYMS[this.gym];
    ctx.fillStyle = 'rgba(0,0,0,0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    panel(ctx, { x: VIEW_W / 2 - 320, y: 50, w: 640, h: 180 }, true, 0.9);
    const k = Math.min(1, this.phaseT / 60);
    text(ctx, 'AUFSTIEG!', VIEW_W / 2, 110, 76 * (0.7 + 0.3 * Math.min(1, this.phaseT / 12)), g.sign.color);
    text(ctx, rankName(this.gym, rank).toUpperCase(), VIEW_W / 2, 186, 44, '#ffffff');
    const p = activeProfile(this.ctx);
    const player = POSES[STYLES[p.baseStyle].stance];
    drawShadow(ctx, 520, 38);
    drawFigure(ctx, solvePose(player, 520, 640, 1), this.playerLook);
    // Verbeugung bei Judo und Karate, sonst Haltung
    const st = POSES[STYLES[this.gym].stance];
    const bow = this.gym === 'judo' || this.gym === 'karate' ? Math.sin(Math.min(1, this.phaseT / 40) * Math.PI) : 0;
    const tPose = withAngles(st, { torso: st.a.torso + bow * 45, head: st.a.head + bow * 50 });
    drawShadow(ctx, 760, 38);
    drawFigure(ctx, solvePose(tPose, 760, 640, -1), TRAINER_LOOKS[this.gym]);
    const belts = BELTS[this.gym];
    if (belts) {
      // Der Gürtel wandert vom Trainer zum Kämpfer
      const color = belts[Math.min(belts.length, rank) - 1];
      const x = 700 - k * 180;
      const y = 470 - Math.sin(k * Math.PI) * 40;
      ctx.fillStyle = color;
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 2;
      ctx.fillRect(x - 70, y - 9, 140, 18);
      ctx.strokeRect(x - 70, y - 9, 140, 18);
      if (this.gym === 'bjj') {
        ctx.fillStyle = color === '#111111' ? '#c62828' : '#111111';
        ctx.fillRect(x + 30, y - 9, 26, 18);
      }
    }
    const j = solvePose(tPose, 760, 640, -1);
    speech(ctx, this.line, j.head.x + 40, j.head.y - 20, 22);
    if (this.phaseT > 45) footer(ctx, 'Enter weiter');
  }

  draw(ctx: CanvasRenderingContext2D): void {
    if (this._phase === 'rankUp') {
      drawGymScene(ctx, this.gym, this.t);
      this.drawRankUp(ctx);
      return;
    }
    this.drawMatch(ctx);
    if (this._phase === 'run') this.drawRun(ctx);
    else this.drawResult(ctx);
  }
}

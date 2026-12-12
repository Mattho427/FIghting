import { cuesFor } from '../audio/cues';
import { sound } from '../audio/sound';
import { AiController } from '../ai/ai';
import type { Intent, KeyboardInput } from '../core/input';
import { Animator, drawTurned } from '../render/animator';
import { Camera, toScreen } from '../render/camera';
import { Ropes } from '../render/ropes';
import { FigureHistory } from '../render/motion/blend';
import { renderAlpha } from '../core/loop';
import { FLOOR_Y, VIEW_H, VIEW_W, drawArena, drawShadow } from '../render/arena';
import type { Accessory } from '../render/accessories';
import { drawFigure, fightLook } from '../render/figure';
import { FONT, controlHints, drawControlHints, drawHud, newHudState, text, type HudState } from '../render/hud';
import { STANCES } from '../render/poses';
import { solvePose } from '../render/skeleton';
import { createMatchFromDefs, stepMatch } from '../sim/match';
import { STYLES, STYLE_ORDER } from '../sim/styles';
import type { Match, MatchConfig, MatchEvent, StyleDef, StyleId } from '../sim/types';

const UI = '"Helvetica Neue", Arial, sans-serif';

export interface Screen {
  readonly name: string;
  /** Ein Simulations-Tick. Gibt einen neuen Bildschirm zurück, um zu wechseln. */
  tick(input: KeyboardInput): Screen | null;
  draw(ctx: CanvasRenderingContext2D): void;
  click?(x: number, y: number): Screen | null;
  /** true, solange Pfeil- und Lauftasten gespielt werden (Taktspiel): dann kein Menü-Klickton. */
  readonly quietKeys?: boolean;
}

export type FightMode = 'quick' | 'underground' | 'sparring' | 'career';

/** Alles, was ein Kampf braucht: fertige Stildaten, Namen, Regeln, Kulisse und wohin es danach geht. */
export interface FightSetup {
  p1: StyleDef;
  p2: StyleDef;
  seed: number;
  /** Namen über den Lebensbalken (der Stilname steht daneben). */
  names: [string, string];
  config?: Partial<MatchConfig>;
  /** Hintergrund statt der Underground-Halle (z. B. das Gym beim Sparring). */
  scene?: (ctx: CanvasRenderingContext2D, t: number) => void;
  mode: FightMode;
  /** Ausdauer, mit der du (Seite 0) startest (Karriere: müde in den Kampf). */
  p1Stamina?: number;
  /** Reaktionszeit der KI in Ticks (Standard 14). */
  aiReaction?: number;
  /** Anteil der Zuschauer in der Halle 0..1 (Standard 1). */
  crowd?: number;
  /** Zubehör (Tattoos, Narben, …) je Seite. */
  accessories?: [Accessory[], Accessory[]];
  /** Nächster Bildschirm nach dem Kampf; m.result ist null, wenn in der Pause abgebrochen wurde. */
  onEnd: (m: Match) => Screen;
}

/** Schnellkampf: zwei Standard-Stile wie in Etappe 1, danach wieder die Auswahl. */
export function quickSetup(p1: StyleId, p2: StyleId, seed: number, back?: () => Screen): FightSetup {
  return {
    p1: STYLES[p1], p2: STYLES[p2], seed, names: ['DU', 'GEGNER'], mode: 'quick',
    onEnd: () => new SelectScreen(STYLE_ORDER, back),
  };
}

/** Nachricht, wenn ein Kampf vorzeitig endet: im Sparring bricht der Trainer ab, sonst KO bzw. TKO. */
export const STOPPAGE_TEXT = 'TRAINER BRICHT AB';

export function styleLook(s: StyleDef, alt = false) {
  return {
    outfit: s.outfit,
    colors: alt ? s.altColors : { topColor: s.outfit.topColor, bottomColor: s.outfit.bottomColor, accent: s.outfit.accent },
  };
}

export function statLines(s: StyleDef): [string, number][] {
  const st = s.stats;
  return [
    ['Stand', (st.power + st.speed + st.footwork) / 3],
    ['Clinch', (st.clinch + st.throws) / 2],
    ['Takedown', (st.takedown + st.tdDefense) / 2],
    ['Boden', (st.groundOffense + st.groundDefense + st.submissions) / 3],
    ['Kondition', st.cardio],
  ];
}

// ---------------------------------------------------------------- Auswahl
export class SelectScreen implements Screen {
  readonly name = 'select';
  private stage: 'player' | 'opponent' = 'player';
  private index = 0;
  private player: StyleId | null = null;
  private t = 0;

  /** back: wohin Esc in der ersten Stufe führt (Titelbild). */
  constructor(private styles: StyleId[] = STYLE_ORDER, readonly back?: () => Screen) {}

  private cardRect(i: number): { x: number; y: number; w: number; h: number } {
    const n = this.styles.length;
    const w = Math.min(165, (VIEW_W - 80) / n - 10);
    const total = n * w + (n - 1) * 10;
    return { x: (VIEW_W - total) / 2 + i * (w + 10), y: 150, w, h: 330 };
  }

  private confirm(): Screen | null {
    const id = this.styles[this.index];
    if (this.stage === 'player') {
      this.player = id;
      this.stage = 'opponent';
      return null;
    }
    return new FightScreen(quickSetup(this.player!, id, (Date.now() & 0xffff) + 1, this.back));
  }

  tick(input: KeyboardInput): Screen | null {
    this.t++;
    const keys = input.consumeKeys();
    input.sample();
    const n = this.styles.length;
    if (keys.has('ArrowLeft')) this.index = (this.index + n - 1) % n;
    if (keys.has('ArrowRight')) this.index = (this.index + 1) % n;
    if (keys.has('Escape') && this.stage === 'player' && this.back) return this.back();
    if (keys.has('Escape') && this.stage === 'opponent') this.stage = 'player';
    if (keys.has('Enter') || keys.has('Space') || keys.has('KeyJ')) return this.confirm();
    return null;
  }

  click(x: number, y: number): Screen | null {
    for (let i = 0; i < this.styles.length; i++) {
      const r = this.cardRect(i);
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        if (this.index === i) return this.confirm();
        this.index = i;
        return null;
      }
    }
    return null;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    drawArena(ctx, this.t, 0.2);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    text(ctx, 'UNDERGROUND FIGHT', VIEW_W / 2, 54, 58, '#e53935');
    text(ctx, this.stage === 'player' ? 'WÄHLE DEINEN STIL' : 'WÄHLE DEINEN GEGNER', VIEW_W / 2, 108, 28, '#ffffff');
    this.styles.forEach((id, i) => {
      const s = STYLES[id]!;
      const r = this.cardRect(i);
      const sel = i === this.index;
      ctx.fillStyle = sel ? 'rgba(229,57,53,0.25)' : 'rgba(20,18,22,0.85)';
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = sel ? '#e53935' : 'rgba(255,255,255,0.15)';
      ctx.lineWidth = sel ? 3 : 1;
      ctx.strokeRect(r.x, r.y, r.w, r.h);
      if (this.player === id && this.stage === 'opponent') text(ctx, 'DU', r.x + 18, r.y + 18, 16, '#66bb6a');
      const alt = this.stage === 'opponent' && this.player === id;
      const bounce = sel ? Math.sin(this.t * 0.15) * 2 : 0;
      ctx.save();
      ctx.translate(r.x + r.w / 2, r.y + 222 + bounce);
      ctx.scale(0.95, 0.95);
      drawFigure(ctx, solvePose(STANCES[s.stance], 0, 0, 1), styleLook(s, alt));
      ctx.restore();
      text(ctx, s.name.toUpperCase(), r.x + r.w / 2, r.y + 246, 22, sel ? '#ffffff' : '#cfcfcf');
      statLines(s).forEach(([label, v], k) => {
        const yy = r.y + 266 + k * 12;
        ctx.font = `10px ${UI}`;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#9e9e9e';
        ctx.fillText(label, r.x + 8, yy + 4);
        ctx.fillStyle = '#333';
        ctx.fillRect(r.x + 62, yy, r.w - 70, 6);
        ctx.fillStyle = v > 70 ? '#66bb6a' : v > 40 ? '#fdd835' : '#e57373';
        ctx.fillRect(r.x + 62, yy, ((r.w - 70) * v) / 100, 6);
      });
    });
    const cur = STYLES[this.styles[this.index]]!;
    text(ctx, cur.description, VIEW_W / 2, 512, 20, '#e0e0e0', 'center', UI);
    text(ctx, '← → wählen   ·   ENTER bestätigen' + (this.stage === 'opponent' ? '   ·   ESC zurück' : ''), VIEW_W / 2, 548, 18, '#bdbdbd', 'center', UI, false);
    // Steuerung
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(140, 574, VIEW_W - 280, 126);
    const lines = [
      'STAND:  A D bewegen   J leicht   K schwer   L Kick   S ducken   LEERTASTE blocken',
      'GREIFEN:  I Clinch   zum Gegner laufen + I Takedown   –   LEERTASTE, wenn er schießt: Sprawl',
      'CLINCH:  J/K/L kurze Schläge, Knie   I Takedown/Wurf   W halten: lösen   (BJJ: S+I Guard ziehen)',
      'BODEN:  I Pass/Sweep/Befreien   L Submission   J/K Schläge   W aufstehen   LEERTASTE in der gelben Zone',
      'SUBMISSION:  im Takt des Rings drücken   ·   ESC im Kampf: Pause',
    ];
    lines.forEach((l, i) => text(ctx, l, VIEW_W / 2, 592 + i * 22, 15, '#eeeeee', 'center', UI, false));
  }
}

// ---------------------------------------------------------------- Kampf
interface Popup {
  /** In Weltkoordinaten (an einem Kämpfer), wird mit der Kamera umgerechnet. */
  world?: boolean;
  text: string;
  x: number;
  y: number;
  size: number;
  color: string;
  life: number;
  max: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

const BIG_EVENTS = new Set(['takedown', 'throw', 'sprawl', 'knockdown', 'sweep', 'subStart', 'tap', 'subEscape', 'escape',
  'position', 'refStandup', 'refBreak', 'roundEnd', 'roundStart', 'ko', 'tko', 'pullGuard', 'followDown', 'standup', 'clinch', 'breakClinch', 'getUp', 'defended']);

export class FightScreen implements Screen {
  readonly name = 'fight';
  readonly match: Match;
  private ai: AiController;
  private anim = new Animator();
  private hud: HudState;
  private popups: Popup[] = [];
  private sparks: Spark[] = [];
  /** Schweißtropfen, die bei harten Treffern vom Kopf fliegen. */
  private drops: Spark[] = [];
  private intro = 110;
  private paused = false;
  private overTicks = 0;

  constructor(readonly setup: FightSetup) {
    this.match = createMatchFromDefs(setup.p1, setup.p2, setup.seed, setup.config);
    this.ai = new AiController(setup.seed * 31 + 7, setup.aiReaction ?? 14);
    if (setup.p1Stamina !== undefined) this.match.fighters[0].stamina = Math.max(0, Math.min(100, setup.p1Stamina));
    this.hud = newHudState(setup.names);
    this.captureFigures();
  }

  get mode(): FightMode {
    return this.setup.mode;
  }

  get aiReaction(): number {
    return this.ai.reaction;
  }

  /** Neuer Kampf mit denselben Einstellungen (Revanche). */
  rematch(): FightScreen {
    return new FightScreen({ ...this.setup, seed: (Date.now() & 0xffff) + 3 });
  }

  tick(input: KeyboardInput): Screen | null {
    const keys = input.consumeKeys();
    const m = this.match;
    if (this.paused) {
      input.sample();
      if (keys.has('Escape')) this.paused = false;
      if (keys.has('KeyQ') || keys.has('Enter')) return this.setup.onEnd(m);
      return null;
    }
    if (keys.has('Escape') && !m.result) {
      this.paused = true;
      return null;
    }
    const player: Intent = input.sample();
    if (this.intro > 0) {
      this.intro--;
      if (this.intro === 0) sound().cues([{ kind: 'bell', power: 1, pan: 0 }]);
      return null;
    }
    stepMatch(m, [player, this.ai.decide(m, 1)]);
    if (this.mode === 'sparring') {
      for (const e of m.events) if (e.type === 'ko' || e.type === 'tko') e.text = STOPPAGE_TEXT;
    }
    this.handleEvents(m.events);
    this.updateEffects();
    if (m.result) {
      this.overTicks++;
      if (this.overTicks > 150) return this.mode === 'sparring' || this.mode === 'career' ? this.setup.onEnd(m) : new ResultScreen(this);
    }
    return null;
  }

  /** Wie voll die Halle ist (0..1), für Publikum und Ton. */
  get crowdFill(): number {
    return this.setup.crowd ?? 1;
  }

  /** Wie viele Schweißtropfen gerade fliegen. */
  get sweatDrops(): number {
    return this.drops.length;
  }

  /** Reagiert auf Ereignisse eines Ticks: Ton, Funken, Tropfen, Einblendungen. */
  handleEvents(events: MatchEvent[]): void {
    sound().cues(cuesFor(events));
    for (const e of events) {
      if ((e.type === 'hit' || e.type === 'counter') && e.side !== undefined) {
        const def = this.match.fighters[1 - e.side];
        const n = Math.min(14, 4 + Math.round((e.strength ?? 2) * 1.5));
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 2 + Math.random() * 4;
          this.sparks.push({ x: def.x - def.facing * 6, y: FLOOR_Y - 150 + Math.random() * 40, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, life: 18 + Math.random() * 10, color: e.type === 'counter' ? '#ffeb3b' : '#ffffff' });
        }
        if ((e.strength ?? 0) >= 4 || e.type === 'counter') this.camera.kick(0.05);
        const hard = (e.strength ?? 0) >= 2 || e.type === 'counter';
        if (hard) {
          // Schweiß spritzt vom Kopf weg, in Schlagrichtung
          const away = -def.facing;
          const k = Math.min(10, 3 + Math.round((e.strength ?? 2) * 1.2));
          for (let i = 0; i < k; i++) {
            const sp = 1.5 + Math.random() * 3.5;
            this.drops.push({ x: def.x + away * 4, y: FLOOR_Y - 172 + Math.random() * 14, vx: away * sp, vy: -1.5 - Math.random() * 2.5, life: 22 + Math.random() * 14, color: 'rgba(210,232,255,0.9)' });
          }
        }
        if (e.text) this.popup(e.text, def.x, FLOOR_Y - 230, 26, '#ffeb3b', 50, true);
      }
      if (e.type === 'whiff' && e.text) this.popup(e.text, e.x ?? VIEW_W / 2, FLOOR_Y - 230, 22, '#90caf9', 40, true);
      if (BIG_EVENTS.has(e.type) && e.text) {
        const good = e.side === 0;
        const neutral = e.side === undefined;
        this.popup(e.text, VIEW_W / 2, 280, e.type === 'tap' || e.type === 'knockdown' ? 64 : 44, neutral ? '#ffffff' : good ? '#a5d6a7' : '#ef9a9a', 80);
      }
    }
  }

  private popup(t: string, x: number, y: number, size: number, color: string, life: number, world = false): void {
    this.popups = this.popups.filter((p) => !(p.y === y && p.size >= 40 && size >= 40));
    this.popups.push({ text: t, x, y, size, color, life, max: life, world });
  }

  /** Bewegt Funken, Tropfen und Einblendungen um einen Tick weiter. */
  updateEffects(): void {
    for (const p of this.popups) {
      p.life--;
      p.y -= 0.4;
    }
    this.popups = this.popups.filter((p) => p.life > 0);
    for (const s of this.sparks) {
      s.x += s.vx;
      s.y += s.vy;
      s.vy += 0.25;
      s.life--;
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);
    for (const d of this.drops) {
      d.x += d.vx;
      d.y += d.vy;
      d.vy += 0.3;
      d.vx *= 0.97;
      d.life--;
    }
    this.drops = this.drops.filter((d) => d.life > 0 && d.y < FLOOR_Y);
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const m = this.match;
    ctx.save();
    if (this.anim.shake > 0.5) ctx.translate((Math.random() - 0.5) * this.anim.shake, (Math.random() - 0.5) * this.anim.shake);
    const view = this.camera.at(renderAlpha());
    this.camera.apply(ctx, view);
    if (this.setup.scene) this.setup.scene(ctx, m.tick + this.intro);
    else {
      drawArena(ctx, m.tick + this.intro, this.anim.hype, this.crowdFill);
      this.ropes.drawBack(ctx);
    }
    const figs = this.history.at(renderAlpha());
    const xs = new Set<number>();
    for (const f of figs) {
      if (xs.has(f.side)) continue;
      xs.add(f.side);
      drawShadow(ctx, f.ax + f.pose.x * f.mirror, m.phase === 'ground' || m.phase === 'submission' ? 70 : 38);
    }
    for (const f of figs) {
      const fighter = m.fighters[f.side];
      drawTurned(ctx, f, () => drawFigure(ctx, solvePose(f.pose, f.ax, f.ay, f.mirror),
        { outfit: fighter.style.outfit, colors: fighter.colors, flash: f.flash, accessories: this.setup.accessories?.[f.side], ...fightLook(fighter) }, f.part));
    }
    if (!this.setup.scene) this.ropes.drawFront(ctx);
    for (const s of this.sparks) {
      ctx.globalAlpha = Math.min(1, s.life / 12);
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
    }
    for (const d of this.drops) {
      ctx.globalAlpha = Math.min(1, d.life / 10);
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, 1.4, 2.4, Math.atan2(d.vy, d.vx) + Math.PI / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    drawHud(ctx, m, this.hud, 0);
    for (const p of this.popups) {
      ctx.globalAlpha = Math.min(1, p.life / 15);
      const grow = 1 + Math.max(0, (p.life - p.max + 8) / 8) * 0.3;
      const at = p.world ? toScreen(view, p.x, p.y) : p;
      text(ctx, p.text, at.x, Math.max(130, at.y), p.size * grow, p.color);
    }
    ctx.globalAlpha = 1;
    const hints = controlHints(m, 0);
    if (hints.length > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(0, VIEW_H - 34, VIEW_W, 34);
      drawControlHints(ctx, hints, VIEW_H - 17);
    }
    if (this.intro > 0 && !this.paused) {
      const spar = this.mode === 'sparring';
      const label = this.intro > 45 ? (spar ? 'SPARRING' : 'RUNDE 1') : spar ? 'LOS!' : 'KÄMPFT!';
      text(ctx, label, VIEW_W / 2, 300, 90, this.intro > 45 ? '#ffffff' : '#e53935');
      text(ctx, `${this.setup.p1.name}  VS  ${this.setup.p2.name}`.toUpperCase(), VIEW_W / 2, 380, 30, '#bdbdbd');
      if (spar) text(ctx, 'Eine Runde · leichter Schaden · bei Gesundheit 0 bricht der Trainer ab', VIEW_W / 2, 424, 20, '#e0e0e0', 'center', UI);
    }
    if (m.phase === 'roundBreak') {
      text(ctx, `RUNDE ${m.round} VORBEI`, VIEW_W / 2, 300, 64, '#ffffff');
      const [a, b] = m.score[m.round - 1];
      text(ctx, `Punkte  ${Math.round(a)} : ${Math.round(b)}`, VIEW_W / 2, 370, 30, '#bdbdbd');
    }
    if (this.paused) {
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      text(ctx, 'PAUSE', VIEW_W / 2, 300, 80, '#ffffff');
      const quit = this.mode === 'quick' ? 'zur Auswahl' : this.mode === 'underground' ? 'zurück in die Stadt' : 'abbrechen (ohne Fortschritt)';
      text(ctx, `ESC weiter   ·   Q / ENTER ${quit}`, VIEW_W / 2, 380, 24, '#bdbdbd', 'center', UI);
    }
  }

  private history = new FigureHistory();
  /** Folgt den Kämpfern und zoomt heran (nur die Welt, nicht Anzeige und Einblendungen). */
  readonly camera = new Camera();
  /** Ringseile (nur in der Arena), schwingen, wenn jemand hineindrückt. */
  readonly ropes = new Ropes();
  private ropeTick = -1;

  /** Nach jedem Tick aufgerufen, damit draw() die aktuellen Figuren hat (gezeichnet als Zwischenbild). */
  captureFigures(): void {
    this.history.push(this.anim.update(this.match), this.match.tick);
    if (this.match.tick !== this.ropeTick) {
      this.ropeTick = this.match.tick;
      const m = this.match;
      this.ropes.update([m.fighters[0].x, m.fighters[1].x], [0, 1].map((i) => m.knockdown?.downed === i));
    }
    this.camera.update(this.match);
  }
}

// ---------------------------------------------------------------- Ergebnis
export class ResultScreen implements Screen {
  readonly name = 'result';
  private t = 0;
  constructor(private fight: FightScreen) {}

  tick(input: KeyboardInput): Screen | null {
    this.t++;
    const keys = input.consumeKeys();
    input.sample();
    this.fight.captureFigures();
    if (this.t > 30 && (keys.has('Enter') || keys.has('Space'))) return this.fight.setup.onEnd(this.fight.match);
    if (this.t > 30 && keys.has('KeyR')) return this.fight.rematch();
    return null;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    this.fight.draw(ctx);
    const r = this.fight.match.result!;
    const a = Math.min(1, this.t / 30);
    ctx.fillStyle = `rgba(0,0,0,${0.65 * a})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.globalAlpha = a;
    const title = r.winner === null ? 'UNENTSCHIEDEN' : r.winner === 0 ? 'SIEG!' : 'NIEDERLAGE';
    const color = r.winner === null ? '#ffffff' : r.winner === 0 ? '#66bb6a' : '#e53935';
    text(ctx, title, VIEW_W / 2, 220, 100, color);
    const method = r.method === 'Entscheidung' ? 'PUNKTENTSCHEIDUNG' : r.method.toUpperCase();
    text(ctx, `${method}${r.detail ? ' – ' + r.detail : ''}`, VIEW_W / 2, 310, 34, '#ffffff');
    const s = Math.floor(r.timeTicks / 60);
    text(ctx, `Runde ${r.round}, ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, VIEW_W / 2, 356, 24, '#bdbdbd', 'center', UI);
    const m = this.fight.match;
    m.score.forEach(([p, q], i) => {
      if (i < m.round) text(ctx, `Runde ${i + 1}:  ${Math.round(p)} : ${Math.round(q)}`, VIEW_W / 2, 410 + i * 30, 20, '#9e9e9e', 'center', UI, false);
    });
    const next = this.fight.mode === 'underground' ? 'ENTER zurück in die Stadt' : 'ENTER neue Auswahl';
    text(ctx, `${next}   ·   R Revanche`, VIEW_W / 2, 560, 26, '#ffffff', 'center', FONT);
    ctx.globalAlpha = 1;
  }
}

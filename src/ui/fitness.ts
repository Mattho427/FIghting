import type { KeyboardInput } from '../core/input';
import { energyFactor } from '../career/week';
import { BODO } from '../fitness/coach';
import { FITNESS_INTRO, createSession, type FitnessKind, type FitnessSession } from '../fitness/sessions';
import { FITNESS_CAP, FITNESS_ENERGY, trainFitness, type FitnessGain } from '../fitness/train';
import { STAT_LABELS } from '../progress/labels';
import { VIEW_H, VIEW_W } from '../render/arena';
import { drawFigure, type FigureLook } from '../render/figure';
import { text } from '../render/hud';
import { STANCES } from '../render/poses';
import { P, grounded, solvePose, withAngles } from '../render/skeleton';
import { STYLES } from '../sim/styles';
import { drawEnergy } from './careerWidgets';
import { activeProfile, type GameContext } from './context';
import type { Screen } from './screens';
import { tiredLine } from './session';
import { UI_FONT, footer, inRect, panel, pick, playerLook, speech, wrap, type Rect } from './widgets';

export type FitnessMode = 'menu' | 'lift' | 'run' | 'result';
const ITEMS = 3;
const SIGN = '#4fc3f7';
/** So viele Pixel pro Tick wandern die Takt-Marken auf die Trefferlinie zu. */
const LANE_SPEED = 5;

const BODO_LOOK: FigureLook = {
  outfit: {
    top: 'singlet', topColor: '#37474f', accent: SIGN, bottom: 'longPants', bottomColor: '#263238',
    skin: '#b07850', hair: '#1b1b1b', muscle: 90,
  },
  colors: { topColor: '#37474f', bottomColor: '#263238', accent: SIGN },
  accessories: ['whistle'],
};

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** Eisenwerk: Bodos Fitnessstudio. Krafttraining (Hantel) und Kardio (Laufband), beides selbst im Takt gespielt. */
export class FitnessScreen implements Screen {
  readonly name = 'fitness';
  private index = 0;
  private t = 0;
  private phaseT = 0;
  private line: string;
  private _mode: FitnessMode = 'menu';
  private _session: FitnessSession | null = null;
  private gain: FitnessGain | null = null;
  /** Tick (im Taktspiel) des letzten Treffers – treibt die Hantel. */
  private lastGoodAt = -999;
  private seenGood = 0;
  /** Schrittphase auf dem Laufband. */
  private runPhase = 0;

  constructor(private ctx: GameContext, private back: () => Screen) {
    const p = activeProfile(ctx);
    this.line = p.career.energy < 30 ? pick(BODO.tired) : pick(BODO.greet);
  }

  get mode(): FitnessMode {
    return this._mode;
  }

  get session(): FitnessSession | null {
    return this._session;
  }

  private itemRect(i: number): Rect {
    return { x: 60, y: 190 + i * 76, w: 420, h: 62 };
  }

  private label(i: number): string {
    return ['Krafttraining', 'Kardio', 'Zurück'][i];
  }

  private start(kind: FitnessKind): void {
    this._session = createSession(kind);
    this._mode = kind;
    this.lastGoodAt = -999;
    this.seenGood = 0;
    this.runPhase = 0;
    this.phaseT = 0;
  }

  private choose(i: number): Screen | null {
    if (i === 0) this.start('lift');
    else if (i === 1) this.start('run');
    else return this.back();
    return null;
  }

  private finish(): void {
    const s = this._session!;
    const r = s.result();
    const p = activeProfile(this.ctx);
    this.gain = trainFitness(p, s.kind, r.quality);
    void this.ctx.save();
    this.line = r.stars >= 4 ? pick(BODO.praise) : r.stars <= 2 ? pick(BODO.scold) : pick(BODO.done);
    this._mode = 'result';
    this.phaseT = 0;
  }

  tick(input: KeyboardInput): Screen | null {
    this.t++;
    this.phaseT++;
    const keys = input.consumeKeys();
    input.consumeText();
    const intent = input.sample();
    const ok = keys.has('Enter') || keys.has('Space');
    if (this._mode === 'lift' || this._mode === 'run') {
      const s = this._session!;
      if (keys.has('Escape')) {
        // Abbruch: nichts verbucht, nichts gespeichert
        this._session = null;
        this._mode = 'menu';
        this.line = 'Schon genug? Dann eben ein andermal.';
        return null;
      }
      s.step(intent);
      if (s.good > this.seenGood) {
        this.seenGood = s.good;
        this.lastGoodAt = s.tick;
      }
      if (s.kind === 'run' && s.tick > FITNESS_INTRO - 30) this.runPhase += Math.PI / this.currentGap(s);
      if (s.done) this.finish();
      return null;
    }
    if (this._mode === 'result') {
      if (this.phaseT > 30 && (ok || keys.has('KeyJ') || keys.has('Escape'))) {
        this._mode = 'menu';
        this._session = null;
      }
      return null;
    }
    if (keys.has('ArrowUp')) this.index = wrap(this.index, -1, ITEMS);
    if (keys.has('ArrowDown')) this.index = wrap(this.index, 1, ITEMS);
    if (ok || keys.has('KeyJ')) return this.choose(this.index);
    if (keys.has('Escape')) return this.back();
    return null;
  }

  click(x: number, y: number): Screen | null {
    if (this._mode === 'result') {
      if (this.phaseT > 30) {
        this._mode = 'menu';
        this._session = null;
      }
      return null;
    }
    if (this._mode !== 'menu') return null;
    for (let i = 0; i < ITEMS; i++) {
      if (!inRect(this.itemRect(i), x, y)) continue;
      if (this.index === i) return this.choose(i);
      this.index = i;
    }
    return null;
  }

  /** Abstand zwischen den Takten, die gerade anstehen. */
  private currentGap(s: FitnessSession): number {
    const b = s.beats;
    const i = Math.max(1, b.findIndex((v) => v >= s.tick));
    return i <= 0 || i >= b.length ? b[b.length - 1] - b[b.length - 2] : b[i] - b[i - 1];
  }

  // ---------- Zeichnen ----------

  private drawHall(ctx: CanvasRenderingContext2D): void {
    // Wand
    const wall = ctx.createLinearGradient(0, 0, 0, 520);
    wall.addColorStop(0, '#1d2226');
    wall.addColorStop(1, '#2b3035');
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, VIEW_W, 520);
    // Spiegel
    for (let i = 0; i < 4; i++) {
      const x = 80 + i * 300;
      ctx.fillStyle = '#3a4650';
      ctx.fillRect(x, 120, 240, 300);
      const g = ctx.createLinearGradient(x, 120, x + 240, 420);
      g.addColorStop(0, 'rgba(255,255,255,0.10)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.02)');
      g.addColorStop(1, 'rgba(255,255,255,0.08)');
      ctx.fillStyle = g;
      ctx.fillRect(x, 120, 240, 300);
      ctx.strokeStyle = '#90a4ae';
      ctx.lineWidth = 3;
      ctx.strokeRect(x, 120, 240, 300);
    }
    // Leuchtschrift
    text(ctx, 'EISENWERK', VIEW_W - 60, 70, 40, SIGN, 'right');
    // Boden: Gummimatten
    ctx.fillStyle = '#16191c';
    ctx.fillRect(0, 520, VIEW_W, VIEW_H - 520);
    ctx.strokeStyle = '#23282c';
    ctx.lineWidth = 2;
    for (let x = 0; x < VIEW_W; x += 160) {
      ctx.beginPath();
      ctx.moveTo(x, 520);
      ctx.lineTo(x - 60, VIEW_H);
      ctx.stroke();
    }
    // Hantelständer links hinten
    ctx.fillStyle = '#455a64';
    ctx.fillRect(40, 440, 180, 10);
    ctx.fillRect(48, 450, 8, 80);
    ctx.fillRect(204, 450, 8, 80);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#212121' : '#37474f';
      ctx.beginPath();
      ctx.arc(64 + i * 26, 430, 11, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** Spieler mit Langhantel; lift 0 = Hantel auf der Brust, 1 = über dem Kopf. */
  private drawLifter(ctx: CanvasRenderingContext2D, x: number, y: number, lift: number, look: FigureLook): void {
    const base = grounded(P(0, -96, -90, -88, 75, -95, 80, -95, 82, 96, 98, 94));
    const pose = withAngles(base, {
      uArmN: mix(75, -88, lift), fArmN: mix(-95, -92, lift),
      uArmF: mix(80, -86, lift), fArmF: mix(-95, -90, lift),
    });
    const j = solvePose(pose, x, y, 1);
    drawFigure(ctx, j, look, 'all');
    // Hantel von der Seite: Stange als kurzer Strich, Scheibe als Kreis
    const h = j.handN;
    ctx.strokeStyle = '#b0bec5';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(h.x - 30, h.y);
    ctx.lineTo(h.x + 30, h.y);
    ctx.stroke();
    ctx.fillStyle = '#212121';
    ctx.beginPath();
    ctx.arc(h.x, h.y, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#546e7a';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#90a4ae';
    ctx.beginPath();
    ctx.arc(h.x, h.y, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  /** Laufband und Läufer im Schritt (phase). */
  private drawRunner(ctx: CanvasRenderingContext2D, x: number, y: number, phase: number, look: FigureLook): void {
    // Laufband
    ctx.fillStyle = '#263238';
    ctx.fillRect(x - 170, y, 340, 26);
    ctx.fillStyle = '#111';
    ctx.fillRect(x - 160, y + 4, 320, 10);
    ctx.strokeStyle = '#37474f';
    ctx.lineWidth = 2;
    const off = (phase * 18) % 40;
    for (let k = -160; k < 160; k += 40) {
      const lx = x + k - off + 40;
      if (lx < x - 160 || lx > x + 160) continue;
      ctx.beginPath();
      ctx.moveTo(lx, y + 4);
      ctx.lineTo(lx, y + 14);
      ctx.stroke();
    }
    ctx.fillStyle = '#455a64';
    ctx.fillRect(x + 150, y - 150, 12, 150);
    ctx.fillRect(x + 110, y - 160, 70, 18);
    ctx.fillStyle = SIGN;
    ctx.fillRect(x + 118, y - 156, 54, 10);
    // Läufer
    const s = Math.sin(phase);
    const pose = grounded(P(0, -96, -78, -76,
      60 - 45 * s, -60, 60 + 45 * s, -60,
      90 + 38 * s, 110 + 25 * Math.max(0, -s), 90 - 38 * s, 110 + 25 * Math.max(0, s)));
    const lift = Math.abs(Math.cos(phase)) * 4;
    drawFigure(ctx, solvePose({ ...pose, y: pose.y - lift }, x - 20, y, 1), look);
  }

  /** Taktspur: Marken wandern von rechts auf die Trefferlinie zu. */
  private drawLane(ctx: CanvasRenderingContext2D, s: FitnessSession): void {
    const r = { x: 300, y: 70, w: 680, h: 74 };
    panel(ctx, r, false, 0.8);
    const hitX = r.x + 90;
    ctx.fillStyle = 'rgba(79,195,247,0.25)';
    ctx.fillRect(hitX - 34, r.y + 6, 68, r.h - 12);
    ctx.strokeStyle = SIGN;
    ctx.lineWidth = 3;
    ctx.strokeRect(hitX - 34, r.y + 6, 68, r.h - 12);
    const next = s.nextBeat();
    const open = next === null ? s.beats.length : s.beats.indexOf(next);
    for (let i = open; i < s.beats.length; i++) {
      const x = hitX + (s.beats[i] - s.tick) * LANE_SPEED;
      if (x > r.x + r.w - 20) break;
      if (x < r.x + 20) continue;
      const label = s.kind === 'lift' ? 'J' : i % 2 === 0 ? '←' : '→';
      const first = i === open;
      ctx.fillStyle = first ? '#ffffff' : '#90a4ae';
      ctx.beginPath();
      ctx.arc(x, r.y + r.h / 2, 24, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, label, x, r.y + r.h / 2 + 2, 26, '#1a1a1a', 'center', UI_FONT, false);
    }
    // Zähler
    const done = open;
    const count = s.kind === 'lift' ? `Wiederholung ${Math.min(done + 1, s.beats.length)} / ${s.beats.length}`
      : `Noch ${Math.max(0, Math.ceil((s.beats[s.beats.length - 1] - s.tick) / 60))} s`;
    text(ctx, count, r.x + r.w - 16, r.y + r.h + 22, 18, '#e0e0e0', 'right', UI_FONT, false);
    text(ctx, `Treffer ${s.good}`, r.x + 16, r.y + r.h + 22, 18, '#a5d6a7', 'left', UI_FONT, false);
  }

  private drawPlay(ctx: CanvasRenderingContext2D): void {
    const s = this._session!;
    const look = playerLook(activeProfile(this.ctx));
    if (s.kind === 'lift') {
      const since = s.tick - this.lastGoodAt;
      const lift = since < 8 ? since / 8 : since < 22 ? 1 : clamp01(1 - (since - 22) / 18);
      this.drawLifter(ctx, 640, 640, lift, look);
    } else {
      this.drawRunner(ctx, 640, 620, this.runPhase, look);
    }
    drawFigure(ctx, solvePose({ ...STANCES.wrestling, y: STANCES.wrestling.y + Math.sin(this.t / 25) * 1.5 }, 1000, 640, -1), BODO_LOOK);
    this.drawLane(ctx, s);
    // Anzählen, „HOCH!“ und Rückmeldung
    if (s.tick < FITNESS_INTRO - 10) {
      const n = Math.ceil((FITNESS_INTRO - 10 - s.tick) / 27);
      text(ctx, n > 0 ? String(Math.min(3, n)) : 'LOS!', 640, 300, 96, '#ffffff');
    } else {
      const next = s.nextBeat();
      if (s.kind === 'lift' && next !== null && Math.abs(next - s.tick) <= 8) text(ctx, 'HOCH!', 1000, 360, 54, '#ffeb3b');
      if (s.lastJudge && s.tick - s.lastJudgeAt < 20) {
        const good = s.lastJudge === 'good';
        text(ctx, good ? 'GUT' : 'DANEBEN', 640, 250, 48, good ? '#66bb6a' : '#ef5350');
      }
    }
    text(ctx, s.kind === 'lift' ? 'KRAFTTRAINING' : 'KARDIO', 60, 50, 30, SIGN, 'left');
    footer(ctx, s.kind === 'lift' ? 'J im Takt von „HOCH!“ · Esc abbrechen' : '← → abwechselnd im Takt · Esc abbrechen');
  }

  private drawStats(ctx: CanvasRenderingContext2D, r: Rect): void {
    const p = activeProfile(this.ctx);
    panel(ctx, r, false, 0.8);
    const rows: [string, number, number, string][] = [
      [STAT_LABELS.power, p.stats.power, FITNESS_CAP, '#ef5350'],
      [STAT_LABELS.cardio, p.stats.cardio, FITNESS_CAP, '#66bb6a'],
      ['Muskeln', p.fitness.muscle, 100, '#ffb74d'],
    ];
    rows.forEach(([label, v, cap, color], i) => {
      const y = r.y + 30 + i * 40;
      text(ctx, label, r.x + 18, y, 16, '#e0e0e0', 'left', UI_FONT, false);
      text(ctx, String(Math.round(v)), r.x + r.w - 18, y, 16, '#ffffff', 'right', UI_FONT, false);
      ctx.fillStyle = '#2a2326';
      ctx.fillRect(r.x + 18, y + 10, r.w - 36, 8);
      ctx.fillStyle = color;
      ctx.fillRect(r.x + 18, y + 10, (r.w - 36) * clamp01(v / 100), 8);
      if (cap < 100) {
        // Studio-Grenze markieren
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(r.x + 18 + (r.w - 36) * (cap / 100) - 1, y + 7, 2, 14);
      }
    });
  }

  private drawResult(ctx: CanvasRenderingContext2D): void {
    const s = this._session!;
    const g = this.gain!;
    const res = s.result();
    const r = { x: 60, y: 150, w: 480, h: 380 };
    const cx = r.x + r.w / 2;
    panel(ctx, r, true, 0.9);
    text(ctx, s.kind === 'lift' ? 'KRAFTTRAINING' : 'KARDIO', cx, r.y + 40, 32, '#ffffff');
    for (let i = 0; i < 5; i++) {
      const on = i < res.stars;
      const pop = on ? clamp01((this.phaseT - i * 8) / 10) : 1;
      text(ctx, '★', cx + (i - 2) * 64, r.y + 110, 58 * (0.6 + 0.4 * pop), on ? '#ffc107' : '#424242');
    }
    text(ctx, `${res.hits} Treffer · ${res.misses} verpasst · ${res.extras} daneben`, cx, r.y + 160, 16, '#e0e0e0', 'center', UI_FONT, false);
    const lines: string[] = [];
    if (s.kind === 'lift') {
      lines.push(g.power > 0 ? `+${g.power.toFixed(1)} ${STAT_LABELS.power}` : `${STAT_LABELS.power}: Studio-Grenze erreicht`);
      lines.push(`+${g.muscle.toFixed(1)} Muskeln`);
    } else {
      lines.push(g.cardio > 0 ? `+${g.cardio.toFixed(1)} ${STAT_LABELS.cardio}` : `${STAT_LABELS.cardio}: Studio-Grenze erreicht`);
    }
    lines.forEach((l, i) => text(ctx, l, cx, r.y + 210 + i * 36, 28, '#a5d6a7'));
    const tired = tiredLine(g.factor);
    if (tired) text(ctx, tired, cx, r.y + 290, 15, '#ffb74d', 'center', UI_FONT, false);
    text(ctx, `−${FITNESS_ENERGY} Energie`, cx, r.y + 318, 16, '#bdbdbd', 'center', UI_FONT, false);
    if (this.phaseT > 30) text(ctx, 'Enter weiter', cx, r.y + 352, 16, '#bdbdbd', 'center', UI_FONT, false);
  }

  draw(ctx: CanvasRenderingContext2D): void {
    this.drawHall(ctx);
    if (this._mode === 'lift' || this._mode === 'run') {
      this.drawPlay(ctx);
      return;
    }
    const p = activeProfile(this.ctx);
    const look = playerLook(p);
    if (this._mode === 'result' && this._session?.kind === 'run') this.drawRunner(ctx, 700, 620, 0, look);
    else if (this._mode === 'result') this.drawLifter(ctx, 700, 640, 0, look);
    else drawFigure(ctx, solvePose({ ...STANCES[STYLES[p.baseStyle].stance], y: STANCES[STYLES[p.baseStyle].stance].y + Math.sin(this.t / 22) * 2 }, 700, 640, 1), look);
    drawFigure(ctx, solvePose({ ...STANCES.wrestling, y: STANCES.wrestling.y + Math.sin(this.t / 25) * 1.5 }, 1000, 640, -1), BODO_LOOK);
    speech(ctx, this.line, 1000, 430);

    text(ctx, 'EISENWERK', 60, 62, 46, SIGN, 'left');
    text(ctx, `Trainer: ${BODO.name}`, 60, 104, 20, '#ffffff', 'left', UI_FONT);
    drawEnergy(ctx, 60, 130, 200, p.career.energy);

    if (this._mode === 'result') {
      this.drawResult(ctx);
      footer(ctx, 'Enter weiter');
      return;
    }
    for (let i = 0; i < ITEMS; i++) {
      const r = this.itemRect(i);
      const sel = i === this.index;
      panel(ctx, r, sel, 0.82);
      text(ctx, this.label(i), r.x + 18, r.y + r.h / 2 + 1, 24, sel ? '#ffffff' : '#cfcfcf', 'left');
      if (i < 2) text(ctx, i === 0 ? `Kraft + Muskeln · ${FITNESS_ENERGY} Energie` : `Kondition · ${FITNESS_ENERGY} Energie`,
        r.x + r.w - 14, r.y + r.h / 2 + 1, 14, '#9e9e9e', 'right', UI_FONT, false);
    }
    this.drawStats(ctx, { x: 60, y: 430, w: 420, h: 136 });
    const factor = energyFactor(p.career.energy);
    const tired = tiredLine(factor);
    if (tired) text(ctx, tired, 60, 590, 15, '#ffb74d', 'left', UI_FONT, false);
    else text(ctx, `Kraft und Kondition bringt das Studio bis ${FITNESS_CAP}.`, 60, 590, 14, '#9e9e9e', 'left', UI_FONT, false);
    footer(ctx, '↑/↓ wählen · Enter los · Esc zurück in die Stadt');
  }
}

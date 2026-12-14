import type { KeyboardInput } from '../core/input';
import { opponentById } from '../career/roster';
import type { WeighIn } from '../career/state';
import { kgText, weighIn } from '../career/weight';
import { VIEW_H, VIEW_W } from '../render/arena';
import { text } from '../render/hud';
import { STYLES } from '../sim/styles';
import { activeProfile, type GameContext } from './context';
import type { Screen } from './screens';
import { ACCENT, UI_FONT, appearanceLook, drawFighterIdle, footer, panel, playerLook, wrapText } from './widgets';

export type WeighPhase = 'me' | 'opp';

/** So lange (Ticks) steht man mindestens auf der Waage, bevor Enter weiterschaltet. */
const HOLD = 20;
const FLOOR = 566;
const SCALE_X = 560;

const GREEN = '#81c784';
const ORANGE = '#ffb74d';
const RED = '#ef5350';

/** Wiegen am Freitagabend im Hinterzimmer des Underground: erst du, dann der Gegner. */
export class WeighInScreen implements Screen {
  readonly name = 'weighin';
  readonly result: WeighIn | null;
  private readonly opponent: string | null;
  private _phase: WeighPhase = 'me';
  private t = 0;
  private phaseT = 0;

  constructor(private ctx: GameContext, private back: () => Screen) {
    const p = activeProfile(ctx);
    this.opponent = p.career.booked?.opponent ?? null;
    this.result = weighIn(p);
    void ctx.save();
  }

  get phase(): WeighPhase {
    return this._phase;
  }

  private advance(): Screen | null {
    if (this.phaseT < HOLD) return null;
    if (this._phase === 'me' && this.result && this.result.verdict !== 'off') {
      this._phase = 'opp';
      this.phaseT = 0;
      return null;
    }
    return this.back();
  }

  tick(input: KeyboardInput): Screen | null {
    this.t++;
    this.phaseT++;
    const keys = input.consumeKeys();
    input.consumeText();
    input.sample();
    if (!this.result) return this.back();
    if (keys.has('Enter') || keys.has('Space') || keys.has('KeyJ')) return this.advance();
    if (keys.has('Escape') && this.phaseT >= HOLD) return this.back();
    return null;
  }

  click(): Screen | null {
    return this.advance();
  }

  // ---------------------------------------------------------------- Zeichnen

  /** Kahler Raum hinter der Halle: Ziegel, eine nackte Glühbirne, Kisten. */
  private drawRoom(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#1a1412';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Ziegel
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    for (let y = 20, row = 0; y < FLOOR; y += 34, row++) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(VIEW_W, y);
      for (let x = (row % 2) * 45; x < VIEW_W; x += 90) {
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 34);
      }
      ctx.stroke();
    }
    // Boden
    ctx.fillStyle = '#241b17';
    ctx.fillRect(0, FLOOR, VIEW_W, VIEW_H - FLOOR);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(0, FLOOR, VIEW_W, 4);
    // Kisten links
    ctx.fillStyle = '#3e2c22';
    ctx.fillRect(70, FLOOR - 120, 150, 120);
    ctx.fillRect(110, FLOOR - 200, 110, 80);
    ctx.strokeStyle = '#2a1d16';
    ctx.lineWidth = 3;
    ctx.strokeRect(70, FLOOR - 120, 150, 120);
    ctx.strokeRect(110, FLOOR - 200, 110, 80);
    // Glühbirne am Kabel, flackert ein wenig
    const flicker = 0.92 + 0.08 * Math.sin(this.t * 0.37) * Math.sin(this.t * 0.11);
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(SCALE_X, 0);
    ctx.lineTo(SCALE_X, 118);
    ctx.stroke();
    const glow = ctx.createRadialGradient(SCALE_X, 130, 10, SCALE_X, 220, 560);
    glow.addColorStop(0, `rgba(255,214,150,${0.42 * flicker})`);
    glow.addColorStop(1, 'rgba(255,214,150,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = `rgba(255,236,190,${flicker})`;
    ctx.beginPath();
    ctx.arc(SCALE_X, 128, 11, 0, Math.PI * 2);
    ctx.fill();
  }

  /** Alte Waage: Plattform, Säule, runde Anzeige mit Zeiger (60 bis 90 kg). */
  private drawScale(ctx: CanvasRenderingContext2D, kg: number): void {
    ctx.fillStyle = '#5d6a70';
    ctx.fillRect(SCALE_X - 70, FLOOR - 14, 140, 14);
    ctx.fillStyle = '#37474f';
    ctx.fillRect(SCALE_X + 96, FLOOR - 250, 14, 250);
    const cx = SCALE_X + 103;
    const cy = FLOOR - 286;
    ctx.fillStyle = '#eceff1';
    ctx.beginPath();
    ctx.arc(cx, cy, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#263238';
    ctx.lineWidth = 4;
    ctx.stroke();
    // Zeiger schwingt sich ein
    const settle = Math.min(1, this.phaseT / 30);
    const wobble = (1 - settle) * Math.sin(this.phaseT * 0.6) * 0.5;
    const k = Math.max(0, Math.min(1, (kg - 60) / 30)) * settle;
    const a = -Math.PI * 0.8 + k * Math.PI * 1.6 - Math.PI / 2 + wobble;
    ctx.strokeStyle = '#c62828';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * 32, cy + Math.sin(a) * 32);
    ctx.stroke();
  }

  private verdict(): { title: string; color: string; lines: string[]; kg: number; name: string } {
    const w = this.result!;
    const o = this.opponent ? opponentById(this.opponent) : undefined;
    const nick = `„${o?.nickname ?? '?'}“`;
    if (this._phase === 'me') {
      const lines: string[] = [];
      let title = 'GEMACHT';
      let color = GREEN;
      if (w.verdict === 'penalty') {
        title = 'ZU SCHWER';
        color = ORANGE;
        lines.push(`${nick} verlangt einen Vorteil: Du gehst müde in den Ring. −3 Respekt.`);
      } else if (w.verdict === 'off') {
        title = 'ABGESAGT';
        color = RED;
        lines.push(`${nick} steigt so nicht mit dir in den Ring. Der Kampf fällt aus. −5 Respekt, −2 Bekanntheit.`);
      } else if (w.over > 0) lines.push('Knapp drüber – der Veranstalter drückt ein Auge zu.');
      if (w.verdict !== 'off') {
        lines.push(w.drained > 0.4 ? 'Du bist ausgezehrt. Trink und iss bis morgen, so viel du kannst.' : 'Jetzt trinken und essen. Morgen ist Kampf.');
      }
      return { title, color, lines, kg: w.me, name: 'DU' };
    }
    const lines: string[] = [];
    let title = 'GEMACHT';
    let color = GREEN;
    if (w.oppOver > 0) {
      title = 'ZU SCHWER';
      color = ORANGE;
      lines.push(`${kgText(w.oppOver)} kg drüber. Er geht müde in den Ring. +2 Respekt für dich.`);
    }
    if (w.oppDrained > 0.4) lines.push('Er wirkt ausgezehrt: eingefallene Wangen, trockene Lippen.');
    else if (w.opp < w.limit - 1) lines.push('Er musste nichts abkochen.');
    return { title, color, lines, kg: w.opp, name: o ? `„${o.nickname.toUpperCase()}“` : 'GEGNER' };
  }

  draw(ctx: CanvasRenderingContext2D): void {
    this.drawRoom(ctx);
    text(ctx, 'WIEGEN', 60, 62, 46, ACCENT, 'left');
    text(ctx, 'Hinterzimmer · Freitagabend', 60, 102, 18, '#ffffff', 'left', UI_FONT);
    const w = this.result;
    if (!w) return;
    const v = this.verdict();
    this.drawScale(ctx, v.kg);
    const p = activeProfile(this.ctx);
    const o = this.opponent ? opponentById(this.opponent) : undefined;
    if (this._phase === 'me') drawFighterIdle(ctx, playerLook(p), STYLES[p.baseStyle].stance, SCALE_X, FLOOR - 14, this.t, 1.05, 1);
    else if (o) {
      drawFighterIdle(ctx, { ...appearanceLook(o.appearance), accessories: [...o.accessories] }, STYLES[o.baseStyle].stance, SCALE_X, FLOOR - 14, this.t, 1.05, 1);
    }

    const r = { x: 800, y: 150, w: 420, h: 330 };
    panel(ctx, r, true, 0.9);
    text(ctx, v.name, r.x + r.w / 2, r.y + 40, 26, '#ffffff');
    text(ctx, `${kgText(v.kg)} kg`, r.x + r.w / 2, r.y + 104, 60, '#ffffff');
    text(ctx, `LIMIT ${kgText(w.limit)} KG`, r.x + r.w / 2, r.y + 150, 18, '#bdbdbd', 'center', UI_FONT);
    // das Urteil erst, wenn der Zeiger steht
    if (this.phaseT >= HOLD) {
      text(ctx, v.title, r.x + r.w / 2, r.y + 196, 40, v.color);
      let y = r.y + 236;
      for (const l of v.lines.flatMap((s) => wrapText(ctx, s, r.w - 40, `15px ${UI_FONT}`))) {
        text(ctx, l, r.x + 20, y, 15, '#e0e0e0', 'left', UI_FONT, false);
        y += 22;
      }
    }
    footer(ctx, this._phase === 'me' && w.verdict !== 'off' ? 'Enter: der Gegner steigt auf die Waage' : 'Enter weiter');
  }
}

import type { KeyboardInput } from '../core/input';
import { INJURY_NAMES, adviceDays, canNumb, dayWord, daysLeft, numb, residual } from '../career/injury';
import type { InjuryKind } from '../career/state';
import { BACKROOM_FLOOR as FLOOR, drawBackroom } from '../render/backroom';
import { text } from '../render/hud';
import { STYLES } from '../sim/styles';
import { activeProfile, type GameContext } from './context';
import type { Screen } from './screens';
import { ACCENT, UI_FONT, drawFighterIdle, footer, inRect, panel, playerLook, wrap, wrapText, type Rect } from './widgets';

/** So lange (Ticks) schaut der Doc mindestens, bevor Enter etwas tut (nach dem Kampf nicht wegdrücken). */
const HOLD = 20;
const DOC_X = 250;
const BULB_X = 380;

type DocItem = 'numb' | 'back';

/** Der Doc im Hinterzimmer: schaut dich an, rät, verbietet nichts. Vor dem Kampf gibt es eine Spritze. */
export class DocScreen implements Screen {
  readonly name = 'doc';
  private t = 0;
  private _selected = 0;
  private line = '';

  /** `fresh`: gerade im Kampf verletzt (oder schlimmer geworden). */
  constructor(private ctx: GameContext, private back: () => Screen, private fresh: InjuryKind[] = []) {}

  get items(): DocItem[] {
    return canNumb(activeProfile(this.ctx).career) ? ['numb', 'back'] : ['back'];
  }

  private run(item: DocItem): Screen | null {
    if (this.t < HOLD) return null;
    if (item === 'back') return this.back();
    numb(activeProfile(this.ctx).career);
    void this.ctx.save();
    this.line = 'Der Doc zieht die Spritze auf. „Am Samstag spürst du nichts. Am Sonntag dafür umso mehr.“';
    this._selected = 0;
    return null;
  }

  tick(input: KeyboardInput): Screen | null {
    this.t++;
    const keys = input.consumeKeys();
    input.consumeText();
    input.sample();
    const items = this.items;
    if (keys.has('ArrowUp')) this._selected = wrap(this._selected, -1, items.length);
    if (keys.has('ArrowDown')) this._selected = wrap(this._selected, 1, items.length);
    this._selected = Math.min(this._selected, items.length - 1);
    if (keys.has('Enter') || keys.has('Space') || keys.has('KeyJ')) return this.run(items[this._selected]);
    if (keys.has('Escape') && this.t >= HOLD) return this.back();
    return null;
  }

  private itemRect(i: number): Rect {
    return { x: 760, y: 560 + i * 52 - (this.items.length - 1) * 52, w: 460, h: 46 };
  }

  click(x: number, y: number): Screen | null {
    const items = this.items;
    for (let i = 0; i < items.length; i++) {
      if (!inRect(this.itemRect(i), x, y)) continue;
      if (this._selected === i) return this.run(items[i]);
      this._selected = i;
    }
    return null;
  }

  // ---------------------------------------------------------------- Zeichnen

  /** Der Doc: sitzt am Tisch, fleckiger Kittel, Brille, Zigarette. */
  private drawDoc(ctx: CanvasRenderingContext2D): void {
    const x = DOC_X;
    const floor = FLOOR;
    // Tisch mit Flasche, Nadel und Verbandszeug
    ctx.fillStyle = '#4e3a2c';
    ctx.fillRect(x + 40, floor - 150, 190, 12);
    ctx.fillRect(x + 50, floor - 138, 10, 138);
    ctx.fillRect(x + 210, floor - 138, 10, 138);
    ctx.fillStyle = '#5d8a4a';
    ctx.fillRect(x + 180, floor - 196, 18, 46);
    ctx.fillRect(x + 185, floor - 210, 8, 14);
    ctx.fillStyle = '#e0e0e0';
    ctx.fillRect(x + 110, floor - 160, 50, 10);
    ctx.fillStyle = '#b0bec5';
    ctx.fillRect(x + 120, floor - 166, 30, 3);
    // Stuhl
    ctx.fillStyle = '#3b2a20';
    ctx.fillRect(x - 40, floor - 110, 80, 10);
    ctx.fillRect(x - 36, floor - 100, 8, 100);
    ctx.fillRect(x + 28, floor - 100, 8, 100);
    ctx.fillRect(x - 40, floor - 230, 8, 130);
    // Beine
    ctx.fillStyle = '#2b2b33';
    ctx.fillRect(x - 10, floor - 124, 70, 22);
    ctx.fillRect(x + 44, floor - 124, 20, 120);
    ctx.fillStyle = '#1b1b1b';
    ctx.fillRect(x + 40, floor - 10, 34, 10);
    // Oberkörper im Kittel
    ctx.fillStyle = '#d7d2c2';
    ctx.beginPath();
    ctx.moveTo(x - 30, floor - 118);
    ctx.lineTo(x + 26, floor - 118);
    ctx.lineTo(x + 30, floor - 230);
    ctx.quadraticCurveTo(x, floor - 252, x - 30, floor - 230);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(120,70,40,0.35)'; // Flecken
    ctx.beginPath();
    ctx.arc(x - 6, floor - 170, 7, 0, Math.PI * 2);
    ctx.arc(x + 12, floor - 150, 5, 0, Math.PI * 2);
    ctx.fill();
    // Arm zum Tisch, Zigarette
    ctx.strokeStyle = '#d7d2c2';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 18, floor - 220);
    ctx.lineTo(x + 52, floor - 180);
    ctx.lineTo(x + 86, floor - 196);
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.fillStyle = '#e8c4a0';
    ctx.beginPath();
    ctx.arc(x + 92, floor - 198, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#eeeeee';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 96, floor - 202);
    ctx.lineTo(x + 112, floor - 208);
    ctx.stroke();
    const glow = 0.6 + 0.4 * Math.sin(this.t * 0.13);
    ctx.fillStyle = `rgba(255,120,40,${glow})`;
    ctx.fillRect(x + 110, floor - 210, 4, 4);
    // Rauch
    ctx.strokeStyle = 'rgba(200,200,200,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const yy = floor - 214 - i * 9;
      const xx = x + 113 + Math.sin(this.t * 0.04 + i * 0.7) * (3 + i);
      if (i === 0) ctx.moveTo(xx, yy);
      else ctx.lineTo(xx, yy);
    }
    ctx.stroke();
    // Kopf: Glatze mit grauem Kranz, Brille
    const hx = x;
    const hy = floor - 268;
    ctx.fillStyle = '#e8c4a0';
    ctx.beginPath();
    ctx.arc(hx, hy, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9e9e9e';
    ctx.beginPath();
    ctx.arc(hx - 4, hy + 2, 22, Math.PI * 0.55, Math.PI * 1.15);
    ctx.lineTo(hx - 4, hy + 2);
    ctx.fill();
    ctx.strokeStyle = '#212121';
    ctx.lineWidth = 2;
    ctx.strokeRect(hx + 8, hy - 6, 11, 8);
    ctx.beginPath();
    ctx.moveTo(hx + 2, hy - 3);
    ctx.lineTo(hx + 8, hy - 3);
    ctx.stroke();
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const p = activeProfile(this.ctx);
    const c = p.career;
    drawBackroom(ctx, this.t, BULB_X);
    text(ctx, 'DER DOC', 60, 62, 46, ACCENT, 'left');
    text(ctx, 'Hinterzimmer · kein Schild an der Tür', 60, 102, 18, '#ffffff', 'left', UI_FONT);
    this.drawDoc(ctx);
    drawFighterIdle(ctx, playerLook(p), STYLES[p.baseStyle].stance, 560, FLOOR - 4, this.t, 1, -1);

    const r = { x: 760, y: 130, w: 460, h: 300 };
    panel(ctx, r, true, 0.9);
    const open = c.injuries.filter((i) => daysLeft(i, c.day) > 0);
    let y = r.y + 36;
    if (!open.length) {
      text(ctx, '„Dir fehlt nichts. Raus hier, ich hab zu tun.“', r.x + 20, y, 17, '#e0e0e0', 'left', UI_FONT, false);
    } else {
      for (const i of open) {
        const isNew = this.fresh.includes(i.kind);
        text(ctx, INJURY_NAMES[i.kind] + (isNew ? ' · frisch' : ''), r.x + 20, y, 19, isNew ? '#ff8a65' : '#ffffff', 'left', UI_FONT);
        text(ctx, `noch ${dayWord(daysLeft(i, c.day))}`, r.x + r.w - 20, y, 15, '#ffca28', 'right', UI_FONT, false);
        // Wie schlimm es gerade noch ist
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(r.x + 20, y + 14, r.w - 40, 6);
        ctx.fillStyle = '#e57373';
        ctx.fillRect(r.x + 20, y + 14, (r.w - 40) * residual(i, c.day), 6);
        y += 46;
      }
      const advice = [`„Mein Rat: ${dayWord(adviceDays(c))} kein Kampf und kein Sparring.`];
      if (open.some((i) => i.kind === 'head')) advice.push('Mit dem Kopf spielt man nicht.');
      advice[advice.length - 1] += '“';
      for (const l of wrapText(ctx, advice.join(' '), r.w - 40, `16px ${UI_FONT}`)) {
        text(ctx, l, r.x + 20, y, 16, '#e0e0e0', 'left', UI_FONT, false);
        y += 22;
      }
      text(ctx, 'Kämpfen kannst du trotzdem – es ist dein Körper.', r.x + 20, y + 6, 14, '#bdbdbd', 'left', UI_FONT, false);
    }
    if (this.line) {
      wrapText(ctx, this.line, 460, `15px ${UI_FONT}`).forEach((l, i) => text(ctx, l, 760, 458 + i * 21, 15, '#ffca28', 'left', UI_FONT, false));
    }
    this.items.forEach((item, i) => {
      const rr = this.itemRect(i);
      const sel = i === this._selected;
      panel(ctx, rr, sel, 0.85);
      const label = item === 'numb' ? 'Spritze für Samstag' : 'Zurück';
      text(ctx, label, rr.x + 14, rr.y + (item === 'numb' ? 15 : 23), 19, sel ? '#ffffff' : '#cfcfcf', 'left');
      if (item === 'numb') text(ctx, 'Rippen, Bein und Arm spürst du kaum – danach wird es schlimmer', rr.x + 14, rr.y + 34, 12, '#bdbdbd', 'left', UI_FONT, false);
    });
    footer(ctx, this.items.length > 1 ? '↑/↓ wählen · Enter bestätigen · Esc zurück' : 'Enter zurück');
  }
}

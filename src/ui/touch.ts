import { text } from '../render/hud';
import type { ControlMode } from '../core/pad';

/** Was die Menü-Belegung zusätzlich zeigt: PLAN (Stadt), TASTATUR (Namenseingabe). */
export interface TouchExtras { plan: boolean; keyboard: boolean }

export interface Control {
  readonly id: string;
  readonly label: string;
  readonly x: number;
  readonly y: number;
  readonly r: number;
  /** Taste, die der Knopf hält; '' beim Steuerkreuz und bei TASTATUR. */
  readonly code: string;
}

const DPAD: Control = { id: 'dpad', label: '', x: 165, y: 545, r: 120, code: '' };
const ACTION: Control[] = [
  DPAD,
  { id: 'light', label: 'LEICHT', x: 1000, y: 625, r: 50, code: 'KeyJ' },
  { id: 'heavy', label: 'SCHWER', x: 1100, y: 545, r: 50, code: 'KeyK' },
  { id: 'kick', label: 'KICK', x: 1205, y: 470, r: 50, code: 'KeyL' },
  { id: 'grab', label: 'GREIFEN', x: 985, y: 505, r: 46, code: 'KeyI' },
  { id: 'block', label: 'BLOCK', x: 1185, y: 625, r: 50, code: 'Space' },
  { id: 'pause', label: 'II', x: 1235, y: 115, r: 30, code: 'Escape' },
];
const MENU: Control[] = [
  DPAD,
  { id: 'ok', label: 'OK', x: 1150, y: 600, r: 56, code: 'Enter' },
  { id: 'back', label: 'ZURÜCK', x: 1018, y: 640, r: 52, code: 'Escape' },
  { id: 'sound', label: 'TON', x: 1240, y: 40, r: 28, code: 'KeyM' },
];
const PLAN: Control = { id: 'plan', label: 'PLAN', x: 1015, y: 530, r: 40, code: 'Tab' };
const KEYBOARD: Control = { id: 'keyboard', label: 'TASTATUR', x: 1150, y: 465, r: 56, code: '' };

const DEAD = 0.25;
const DIR8 = [['ArrowRight'], ['ArrowRight', 'ArrowDown'], ['ArrowDown'], ['ArrowDown', 'ArrowLeft'],
  ['ArrowLeft'], ['ArrowLeft', 'ArrowUp'], ['ArrowUp'], ['ArrowUp', 'ArrowRight']];

/** Richtung(en) des Steuerkreuzes für den Abstand (dx, dy) zur Mitte; innen eine Totzone. */
export function dpadCodes(dx: number, dy: number, r: number): string[] {
  if (Math.hypot(dx, dy) < r * DEAD) return [];
  const sector = ((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8;
  return [...DIR8[sector]];
}

interface Finger { control: Control; dirs: string[] }

/** Gezeichnete Bedienelemente für Finger: jeder Finger hält, was er beim Aufsetzen getroffen hat. */
export class TouchControls {
  private readonly fingers = new Map<number, Finger>();

  layout(mode: ControlMode, extras: TouchExtras): Control[] {
    if (mode === 'action') return ACTION;
    const out = [...MENU];
    if (extras.plan) out.push(PLAN);
    if (extras.keyboard) out.push(KEYBOARD);
    return out;
  }

  /** Finger setzt auf. Gibt das getroffene Element zurück, sonst null (dann ist es ein Tipp ins Bild). */
  down(id: number, x: number, y: number, mode: ControlMode, extras: TouchExtras): Control | null {
    let best: Control | null = null;
    let bestD = Infinity;
    for (const c of this.layout(mode, extras)) {
      const d = Math.hypot(x - c.x, y - c.y);
      if (d <= c.r * 1.2 && d / c.r < bestD) { best = c; bestD = d / c.r; }
    }
    if (!best) return null;
    this.fingers.set(id, { control: best, dirs: best === DPAD ? dpadCodes(x - best.x, y - best.y, best.r) : [] });
    return best;
  }

  move(id: number, x: number, y: number): void {
    const f = this.fingers.get(id);
    if (!f || f.control !== DPAD) return;
    const dx = x - DPAD.x;
    const dy = y - DPAD.y;
    // Weit vom Steuerkreuz weg: letzte Richtung bleiben, damit ein abrutschender Daumen nicht stehen bleibt.
    if (Math.hypot(dx, dy) > DPAD.r * 1.6) return;
    f.dirs = dpadCodes(dx, dy, DPAD.r);
  }

  up(id: number): void {
    this.fingers.delete(id);
  }

  clear(): void {
    this.fingers.clear();
  }

  codes(): Set<string> {
    const out = new Set<string>();
    for (const f of this.fingers.values()) {
      if (f.control === DPAD) f.dirs.forEach((d) => out.add(d));
      else if (f.control.code) out.add(f.control.code);
    }
    return out;
  }

  draw(ctx: CanvasRenderingContext2D, mode: ControlMode, extras: TouchExtras): void {
    const held = this.codes();
    const pressed = new Set([...this.fingers.values()].map((f) => f.control.id));
    ctx.save();
    ctx.lineWidth = 3;
    for (const c of this.layout(mode, extras)) {
      const on = pressed.has(c.id);
      ctx.fillStyle = on ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.09)';
      ctx.strokeStyle = 'rgba(255,255,255,0.38)';
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (c === DPAD) this.drawArrows(ctx, held);
      else text(ctx, c.label, c.x, c.y + Math.round(c.r * 0.12) + 4, c.r < 35 ? 15 : c.label.length > 7 ? 15 : 17, on ? '#ffffff' : 'rgba(255,255,255,0.85)', 'center');
    }
    ctx.restore();
  }

  private drawArrows(ctx: CanvasRenderingContext2D, held: Set<string>): void {
    const arrows: [string, number][] = [['ArrowRight', 0], ['ArrowDown', Math.PI / 2], ['ArrowLeft', Math.PI], ['ArrowUp', -Math.PI / 2]];
    for (const [code, a] of arrows) {
      const cx = DPAD.x + Math.cos(a) * DPAD.r * 0.62;
      const cy = DPAD.y + Math.sin(a) * DPAD.r * 0.62;
      const s = 22;
      ctx.fillStyle = held.has(code) ? '#ffffff' : 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * s, cy + Math.sin(a) * s);
      ctx.lineTo(cx + Math.cos(a + 2.3) * s, cy + Math.sin(a + 2.3) * s);
      ctx.lineTo(cx + Math.cos(a - 2.3) * s, cy + Math.sin(a - 2.3) * s);
      ctx.closePath();
      ctx.fill();
    }
  }
}

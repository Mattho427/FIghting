export type ControlMode = 'action' | 'menu';
export interface PadState { buttons: boolean[]; axes: number[] }

const DIRS: Record<number, string> = { 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight' };
const ACTION: Record<number, string> = { 2: 'KeyJ', 3: 'KeyK', 1: 'KeyL', 0: 'KeyI', 4: 'Space', 5: 'Space', 6: 'Space', 7: 'Space', 9: 'Escape' };
const MENU: Record<number, string> = { 0: 'Enter', 1: 'Escape', 3: 'Tab', 9: 'Escape' };
const STICK = 0.5;

/** Standard-Gamepad → Tastencodes; beim Belegungswechsel bleiben gehaltene Knöpfe bis zum Loslassen gesperrt. */
export class PadMapper {
  private mode: ControlMode | null = null;
  private readonly blocked = new Set<number>();

  codes(pad: PadState | null, mode: ControlMode): Set<string> {
    const out = new Set<string>();
    if (!pad) { this.blocked.clear(); this.mode = mode; return out; }
    if (this.mode !== null && this.mode !== mode) {
      pad.buttons.forEach((b, i) => { if (b && !DIRS[i]) this.blocked.add(i); });
    }
    this.mode = mode;
    const map = mode === 'action' ? ACTION : MENU;
    pad.buttons.forEach((b, i) => {
      if (!b) { this.blocked.delete(i); return; }
      if (DIRS[i]) out.add(DIRS[i]);
      else if (!this.blocked.has(i) && map[i]) out.add(map[i]);
    });
    const [x = 0, y = 0] = pad.axes;
    if (x <= -STICK) out.add('ArrowLeft');
    if (x >= STICK) out.add('ArrowRight');
    if (y <= -STICK) out.add('ArrowUp');
    if (y >= STICK) out.add('ArrowDown');
    return out;
  }
}

/** Bildschirmtastatur: Feldinhalt vorher/nachher → Löschtasten und getippte Zeichen (funktioniert auch mit Wortvorschlägen). */
export function textKeys(before: string, after: string): { code: string; key: string }[] {
  const a = [...before];
  const b = [...after];
  let same = 0;
  while (same < a.length && same < b.length && a[same] === b[same]) same++;
  const out: { code: string; key: string }[] = [];
  for (let i = same; i < a.length; i++) out.push({ code: 'Backspace', key: 'Backspace' });
  for (const ch of b.slice(same)) out.push({ code: 'Unidentified', key: ch });
  return out;
}

interface RawPad { connected?: boolean; axes: readonly number[]; buttons: readonly { pressed: boolean }[] }

/** Erstes verbundenes Gamepad; null ohne Pad, ohne API oder wenn die Seite (eingebettet) es nicht darf. */
export function readPad(getPads: (() => ArrayLike<RawPad | null>) | undefined): PadState | null {
  if (typeof getPads !== 'function') return null;
  let list: ArrayLike<RawPad | null>;
  try {
    list = getPads() ?? [];
  } catch {
    return null;
  }
  for (const p of Array.from(list)) if (p && p.connected !== false) return { buttons: p.buttons.map((b) => b.pressed), axes: [...p.axes] };
  return null;
}

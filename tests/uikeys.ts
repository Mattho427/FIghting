import { KeyboardInput } from '../src/core/input';
import type { FighterProfile } from '../src/progress/types';
import type { SaveStore, SlotIndex } from '../src/save/store';
import type { Screen } from '../src/ui/screens';

/** Tastatur-Attrappe: echte KeyboardInput an einem EventTarget, Tasten werden als Ereignisse geschickt. */
export class FakeKeys {
  readonly target = new EventTarget();
  readonly input = new KeyboardInput(this.target);

  private send(type: string, code: string, key: string): void {
    this.target.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { code, key, repeat: false }));
  }

  press(code: string, key = code): void {
    this.send('keydown', code, key);
    this.send('keyup', code, key);
  }

  /** Taste drücken und gedrückt halten (bis release). */
  hold(code: string): void {
    this.send('keydown', code, code);
  }

  release(code: string): void {
    this.send('keyup', code, code);
  }

  /** Tippt Text Zeichen für Zeichen (mit passenden Tasten-Codes). */
  type(s: string): void {
    for (const ch of s) {
      const up = ch.toUpperCase();
      const code = /[A-Z]/.test(up) ? `Key${up}` : ch === ' ' ? 'Space' : /[0-9]/.test(ch) ? `Digit${ch}` : 'Unidentified';
      this.press(code, ch);
    }
  }
}

/** Führt einen Tick aus und gibt den Bildschirm danach zurück. */
export function step(s: Screen, k: FakeKeys, n = 1): Screen {
  let cur = s;
  for (let i = 0; i < n; i++) cur = cur.tick(k.input) ?? cur;
  return cur;
}

/** Tippen bzw. Drücken und danach einen Tick. */
export function key(s: Screen, k: FakeKeys, code: string): Screen {
  k.press(code);
  return step(s, k);
}

export class MemoryStore implements SaveStore {
  readonly kind = 'local' as const;
  saves: [number, FighterProfile | null][] = [];
  constructor(public data: (FighterProfile | null)[] = [null, null, null]) {}
  async load() {
    return this.data.map((p) => (p ? structuredClone(p) : null));
  }
  async saveSlot(i: SlotIndex, p: FighterProfile | null) {
    this.saves.push([i, p ? structuredClone(p) : null]);
    this.data[i] = p ? structuredClone(p) : null;
  }
}

/** Platzhalter für das Viertel (kommt in Task 10). */
export class Marker implements Screen {
  constructor(readonly name: string) {}
  tick() {
    return null;
  }
  draw() {}
}

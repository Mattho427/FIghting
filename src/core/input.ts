export interface Buttons {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  light: boolean;
  heavy: boolean;
  kick: boolean;
  block: boolean;
  grab: boolean;
}

export interface Intent {
  held: Buttons;
  pressed: Buttons;
}

const KEYS: (keyof Buttons)[] = ['left', 'right', 'up', 'down', 'light', 'heavy', 'kick', 'block', 'grab'];

export function emptyButtons(): Buttons {
  return { left: false, right: false, up: false, down: false, light: false, heavy: false, kick: false, block: false, grab: false };
}

export function makeIntent(prev: Buttons, now: Buttons): Intent {
  const pressed = emptyButtons();
  for (const k of KEYS) pressed[k] = now[k] && !prev[k];
  return { held: { ...now }, pressed };
}

export const NO_INTENT: Intent = { held: emptyButtons(), pressed: emptyButtons() };

const KEY_MAP: Record<string, keyof Buttons> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  KeyJ: 'light',
  KeyK: 'heavy',
  KeyL: 'kick',
  Space: 'block',
  KeyI: 'grab',
};

/** Liest die Tastatur. sample() einmal pro Simulations-Tick aufrufen. */
export class KeyboardInput {
  private now = emptyButtons();
  private prev = emptyButtons();
  /** Tasten, die zwischen zwei Ticks kurz gedrückt und wieder losgelassen wurden. */
  private tapped = emptyButtons();
  /** Alle seit dem letzten consumeKeys() gedrückten Tasten-Codes (für Menüs). */
  private codes = new Set<string>();
  /** Getippte Zeichen seit dem letzten consumeText() (Rücktaste als \b). */
  private typed = '';

  constructor(target: EventTarget) {
    target.addEventListener('keydown', (e) => {
      const ev = e as KeyboardEvent;
      if (!ev.repeat) this.codes.add(ev.code);
      if (typeof ev.key === 'string' && ev.key.length === 1 && !ev.ctrlKey && !ev.metaKey) this.typed += ev.key;
      else if (ev.key === 'Backspace') this.typed += '\b';
      if (ev.code === 'Enter' || ev.code === 'Escape' || ev.code === 'Tab') ev.preventDefault();
      const b = KEY_MAP[ev.code];
      if (!b) return;
      ev.preventDefault();
      if (!this.now[b]) this.tapped[b] = true;
      this.now[b] = true;
    });
    target.addEventListener('keyup', (e) => {
      const ev = e as KeyboardEvent;
      const b = KEY_MAP[ev.code];
      if (!b) return;
      ev.preventDefault();
      this.now[b] = false;
    });
    target.addEventListener('blur', () => {
      this.now = emptyButtons();
    });
  }

  /** Gibt die seit dem letzten Aufruf gedrückten Tasten-Codes zurück und leert die Liste. */
  consumeKeys(): Set<string> {
    const c = this.codes;
    this.codes = new Set();
    return c;
  }

  /** Gibt den seit dem letzten Aufruf getippten Text zurück (für Namensfelder). */
  consumeText(): string {
    const t = this.typed;
    this.typed = '';
    return t;
  }

  sample(): Intent {
    const intent = makeIntent(this.prev, this.now);
    for (const k of KEYS) {
      if (this.tapped[k] && !intent.pressed[k] && !this.prev[k]) intent.pressed[k] = true;
    }
    this.prev = { ...this.now };
    this.tapped = emptyButtons();
    return intent;
  }
}

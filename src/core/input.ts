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

/** W A S D lenken genau wie die Pfeiltasten (auch in Menüs). */
export const WASD: Record<string, string> = { KeyW: 'ArrowUp', KeyA: 'ArrowLeft', KeyS: 'ArrowDown', KeyD: 'ArrowRight' };

/** Lenktaste: Pfeil oder W/A/S/D (z. B. für den Menü-Klickton). */
export function isNavKey(code: string): boolean {
  return code.startsWith('Arrow') || code in WASD;
}

const KEY_MAP: Record<string, keyof Buttons> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  KeyA: 'left',
  KeyD: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyJ: 'light',
  KeyK: 'heavy',
  KeyL: 'kick',
  Space: 'block',
  KeyI: 'grab',
};

/** Zwei Spieler an einer Tastatur: Spieler 1 links. */
export const VERSUS_P1: Record<string, keyof Buttons> = {
  KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down',
  KeyF: 'light', KeyG: 'heavy', KeyH: 'kick', Space: 'block', KeyE: 'grab',
};

/** Zwei Spieler an einer Tastatur: Spieler 2 rechts (Pfeile, J K L oder Ziffernblock). */
export const VERSUS_P2: Record<string, keyof Buttons> = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
  KeyJ: 'light', KeyK: 'heavy', KeyL: 'kick', KeyI: 'grab', ShiftRight: 'block',
  Numpad1: 'light', Numpad2: 'heavy', Numpad3: 'kick', Numpad5: 'grab', Numpad0: 'block',
};

/** Knöpfe eines Spielers aus einer Tastenbelegung: gehalten, und kurz zwischen zwei Ticks getippt. */
class ButtonTracker {
  now = emptyButtons();
  private prev = emptyButtons();
  private tapped = emptyButtons();
  private down = new Set<string>();

  constructor(readonly map: Record<string, keyof Buttons>) {}

  press(code: string): boolean {
    const b = this.map[code];
    if (!b) return false;
    this.down.add(code);
    if (!this.now[b]) this.tapped[b] = true;
    this.now[b] = true;
    return true;
  }

  release(code: string): boolean {
    const b = this.map[code];
    if (!b) return false;
    this.down.delete(code);
    this.now[b] = [...this.down].some((c) => this.map[c] === b);
    return true;
  }

  clear(): void {
    this.now = emptyButtons();
    this.down.clear();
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

/** Liest die Tastatur. sample() einmal pro Simulations-Tick aufrufen. */
export class KeyboardInput {
  private now = emptyButtons();
  private prev = emptyButtons();
  /** Tasten, die zwischen zwei Ticks kurz gedrückt und wieder losgelassen wurden. */
  private tapped = emptyButtons();
  /** Belegung für zwei Spieler an einer Tastatur. */
  private versus: [ButtonTracker, ButtonTracker] = [new ButtonTracker(VERSUS_P1), new ButtonTracker(VERSUS_P2)];
  /** Alle seit dem letzten consumeKeys() gedrückten Tasten-Codes (für Menüs). */
  private codes = new Set<string>();
  /** Getippte Zeichen seit dem letzten consumeText() (Rücktaste als \b). */
  private typed = '';
  /** Gerade gehaltene Tasten-Codes: eine Richtung bleibt, solange noch eine ihrer Tasten unten ist. */
  private down = new Set<string>();

  constructor(target: EventTarget) {
    target.addEventListener('keydown', (e) => {
      const ev = e as KeyboardEvent;
      if (!ev.repeat) {
        this.codes.add(ev.code);
        if (WASD[ev.code]) this.codes.add(WASD[ev.code]);
      }
      if (typeof ev.key === 'string' && ev.key.length === 1 && !ev.ctrlKey && !ev.metaKey) this.typed += ev.key;
      else if (ev.key === 'Backspace') this.typed += '\b';
      if (ev.code === 'Enter' || ev.code === 'Escape' || ev.code === 'Tab') ev.preventDefault();
      let mine = false;
      for (const v of this.versus) mine = v.press(ev.code) || mine;
      if (mine) ev.preventDefault();
      const b = KEY_MAP[ev.code];
      if (!b) return;
      ev.preventDefault();
      this.down.add(ev.code);
      if (!this.now[b]) this.tapped[b] = true;
      this.now[b] = true;
    });
    target.addEventListener('keyup', (e) => {
      const ev = e as KeyboardEvent;
      for (const v of this.versus) v.release(ev.code);
      const b = KEY_MAP[ev.code];
      if (!b) return;
      ev.preventDefault();
      this.down.delete(ev.code);
      this.now[b] = [...this.down].some((c) => KEY_MAP[c] === b);
    });
    target.addEventListener('blur', () => {
      this.now = emptyButtons();
      this.down.clear();
      for (const v of this.versus) v.clear();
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

  /** Zwei Spieler an einer Tastatur: je ein Intent (statt sample() aufrufen). */
  sampleVersus(): [Intent, Intent] {
    this.sample();
    return [this.versus[0].sample(), this.versus[1].sample()];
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

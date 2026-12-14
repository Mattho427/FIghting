/** Schickt Tasten von Touch und Gamepad als Tastatur-Ereignisse; jede Quelle meldet ihren Satz, nur Änderungen gehen raus. */
export class VirtualKeys {
  private readonly sources = new Map<string, Set<string>>();
  private readonly down = new Set<string>();

  constructor(private readonly target: EventTarget) {}

  sync(source: string, codes: Iterable<string>): void {
    this.sources.set(source, new Set(codes));
    this.apply();
  }

  releaseAll(): void {
    this.sources.clear();
    this.apply();
  }

  private apply(): void {
    const want = new Set<string>();
    for (const set of this.sources.values()) for (const c of set) want.add(c);
    for (const c of want) if (!this.down.has(c)) { this.down.add(c); this.send('keydown', c); }
    for (const c of [...this.down]) if (!want.has(c)) { this.down.delete(c); this.send('keyup', c); }
  }

  private send(type: 'keydown' | 'keyup', code: string): void {
    // key = code (nie ein Einzelzeichen), damit virtuelle Tasten nichts ins Namensfeld tippen.
    this.target.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { code, key: code, repeat: false }));
  }
}

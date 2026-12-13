/**
 * Merkt sich, welcher Angriff des Gegners auf welchen folgt (Paare vorher → nachher),
 * und sagt den nächsten voraus, sobald eine Folge klar genug ist.
 */
export class AttackMemory {
  private pairs = new Map<string, Map<string, number>>();
  private last: string | null = null;

  constructor(private readonly minSamples: number) {}

  observe(id: string): void {
    if (this.last !== null) {
      let next = this.pairs.get(this.last);
      if (!next) {
        next = new Map();
        this.pairs.set(this.last, next);
      }
      next.set(id, (next.get(id) ?? 0) + 1);
    }
    this.last = id;
  }

  /** Wahrscheinlichster nächster Angriff, wenn er mindestens `minSamples` Mal und in ≥ 60 % der Fälle folgte. */
  predict(): string | null {
    if (this.last === null) return null;
    const next = this.pairs.get(this.last);
    if (!next) return null;
    let total = 0;
    let best: string | null = null;
    let bestN = 0;
    for (const [id, n] of next) {
      total += n;
      if (n > bestN) {
        best = id;
        bestN = n;
      }
    }
    return bestN >= this.minSamples && bestN / total >= 0.6 ? best : null;
  }
}

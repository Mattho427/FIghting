export const TICK_RATE = 60;
export const TICK_MS = 1000 / TICK_RATE;
const MAX_STEPS = 5;

/** Feste Simulationsschritte (60/s), getrennt vom Zeichnen. */
export class FixedLoop {
  private acc = 0;
  private last = 0;
  private raf = 0;
  private running = false;

  constructor(private step: () => void, private render: () => void) {}

  advance(ms: number): number {
    this.acc += ms;
    let n = 0;
    while (this.acc >= TICK_MS - 1e-9 && n < MAX_STEPS) {
      this.step();
      this.acc -= TICK_MS;
      n++;
    }
    if (n === MAX_STEPS && this.acc > TICK_MS) this.acc = 0;
    return n;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const frame = (t: number) => {
      if (!this.running) return;
      this.advance(Math.min(250, t - this.last));
      this.last = t;
      this.render();
      this.raf = requestAnimationFrame(frame);
    };
    this.raf = requestAnimationFrame(frame);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }
}

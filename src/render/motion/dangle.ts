/**
 * Gedämpftes Pendel (nur fürs Bild): Pferdeschwanz und Gürtelenden hängen daran.
 * Winkel im Bogenmaß gegen die Senkrechte, positiv = Ende nach rechts (Bildschirm).
 */

/** Steifigkeit aus Schwerkraft/Länge, Dämpfung, Kopplung an die Beschleunigung des Aufhängepunkts. */
const GRAVITY = 0.02;
const DAMPING = 0.07;
const COUPLING = 0.035;
/** Weiter schwingt es nicht (Bogenmaß). */
export const DANGLE_MAX = 1.2;

export class Dangle {
  angle = 0;
  private vel = 0;

  /** Ein Bild weiter; `ax`, `ay`: Beschleunigung des Aufhängepunkts (px je Bild², Bildschirm). */
  step(ax: number, ay: number): void {
    const s = Math.sin(this.angle);
    const c = Math.cos(this.angle);
    // beschleunigt der Punkt nach rechts, bleibt das Ende zurück (schwingt nach links); Stoß nach oben drückt es nach unten
    const acc = -GRAVITY * (1 + Math.max(-0.9, -ay * 0.2)) * s - COUPLING * ax * c - DAMPING * this.vel;
    this.vel += acc;
    this.angle += this.vel;
    if (Math.abs(this.angle) > DANGLE_MAX) {
      this.angle = Math.sign(this.angle) * DANGLE_MAX;
      this.vel *= -0.3;
    }
    // ganz in Ruhe: genau 0 (kein Rundungsrest, der ewig zittert)
    if (Math.abs(this.angle) < 1e-5 && Math.abs(this.vel) < 1e-5) {
      this.angle = 0;
      this.vel = 0;
    }
  }
}

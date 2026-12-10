/** Hellt (f > 1) oder dunkelt (f < 1) eine Hex-Farbe ab. */
export function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

export function mix(a: string, b: string, t: number): string {
  const na = parseInt(a.slice(1), 16);
  const nb = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((na >> s) & 255) * (1 - t) + ((nb >> s) & 255) * t);
  return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`;
}

/** Wahrgenommene Helligkeit 0..1. */
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
}

/** Kennfarbe eines Kämpfers, die auf dunklem Grund lesbar ist (Akzent, sonst Oberteil, sonst aufgehellt). */
export function labelColor(c: { topColor: string; accent: string }): string {
  for (const x of [c.accent, c.topColor]) {
    const l = luminance(x);
    if (l > 0.3 && l < 0.97) return x;
  }
  return luminance(c.topColor) >= 0.97 ? '#f5d142' : mix(c.topColor, '#ffffff', 0.55);
}

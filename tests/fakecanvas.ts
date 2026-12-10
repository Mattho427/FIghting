/** Canvas-2D-Attrappe: nimmt jede Eigenschaft an und zählt Zeichenaufrufe. */
export interface FakeCtx {
  ctx: CanvasRenderingContext2D;
  calls: Record<string, number>;
  /** Zeichenaufrufe, die wirklich Pixel erzeugen. */
  draws(): number;
  /** Prüfsumme über alle Zahlen-Argumente (ändert sich, wenn sich etwas bewegt). */
  sum(): number;
  /** Alle gezeichneten Texte (fillText), in Reihenfolge. */
  texts: string[];
  reset(): void;
}

const DRAWING = ['fill', 'stroke', 'fillRect', 'strokeRect', 'fillText', 'strokeText', 'drawImage'];

export function fakeCtx(): FakeCtx {
  const calls: Record<string, number> = {};
  let sum = 0;
  let n = 0;
  const texts: string[] = [];
  const props: Record<string, unknown> = {};
  const gradient = { addColorStop: () => {} };
  const ctx = new Proxy({} as CanvasRenderingContext2D, {
    get(_t, key: string) {
      if (key in props) return props[key];
      if (key === 'canvas') return { width: 1280, height: 720 };
      return (...args: unknown[]) => {
        calls[key] = (calls[key] ?? 0) + 1;
        if (key === 'fillText') texts.push(String(args[0]));
        for (const a of args) {
          if (typeof a !== 'number') continue;
          if (!Number.isFinite(a)) throw new Error(`${key}: ungültige Zahl ${a}`);
          sum += a * ((n++ % 97) + 1);
        }
        if (key === 'createLinearGradient' || key === 'createRadialGradient' || key === 'createPattern') return gradient;
        if (key === 'measureText') return { width: 10 };
        return undefined;
      };
    },
    set(_t, key: string, value) {
      props[key] = value;
      return true;
    },
  });
  return {
    ctx,
    calls,
    draws: () => DRAWING.reduce((acc, k) => acc + (calls[k] ?? 0), 0),
    sum: () => sum,
    texts,
    reset: () => {
      texts.length = 0;
      for (const k of Object.keys(calls)) delete calls[k];
      sum = 0;
      n = 0;
    },
  };
}

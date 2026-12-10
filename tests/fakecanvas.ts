/** Canvas-2D-Attrappe: nimmt jede Eigenschaft an und zählt Zeichenaufrufe. */
export interface FakeCtx {
  ctx: CanvasRenderingContext2D;
  calls: Record<string, number>;
  /** Zeichenaufrufe, die wirklich Pixel erzeugen. */
  draws(): number;
  reset(): void;
}

const DRAWING = ['fill', 'stroke', 'fillRect', 'strokeRect', 'fillText', 'strokeText', 'drawImage'];

export function fakeCtx(): FakeCtx {
  const calls: Record<string, number> = {};
  const props: Record<string, unknown> = {};
  const gradient = { addColorStop: () => {} };
  const ctx = new Proxy({} as CanvasRenderingContext2D, {
    get(_t, key: string) {
      if (key in props) return props[key];
      if (key === 'canvas') return { width: 1280, height: 720 };
      return (...args: unknown[]) => {
        calls[key] = (calls[key] ?? 0) + 1;
        for (const a of args) if (typeof a === 'number' && !Number.isFinite(a)) throw new Error(`${key}: ungültige Zahl ${a}`);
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
    draws: () => DRAWING.reduce((n, k) => n + (calls[k] ?? 0), 0),
    reset: () => {
      for (const k of Object.keys(calls)) delete calls[k];
    },
  };
}

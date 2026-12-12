import { VIEW_H, VIEW_W } from '../src/render/arena';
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

/** Misst, ob ein Bild lückenlos bedeckt ist (nur fillRect über die volle Breite zählt). */
export function coverageCtx() {
  const rects: [number, number, number, number][] = [];
  let tx = 0;
  let ty = 0;
  const stack: [number, number][] = [];
  const ctx = new Proxy({} as CanvasRenderingContext2D, {
    get(_t, k: string) {
      if (k === 'translate') return (x: number, y: number) => { tx += x; ty += y; };
      if (k === 'save') return () => stack.push([tx, ty]);
      if (k === 'restore') return () => { [tx, ty] = stack.pop() ?? [0, 0]; };
      if (k === 'fillRect') return (x: number, y: number, w: number, h: number) => rects.push([x + tx, y + ty, w, h]);
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop: () => {} });
      if (k === 'measureText') return () => ({ width: 10 });
      return () => {};
    },
    set: () => true,
  });
  /** Höhe, die nicht von Rechtecken über die volle Breite bedeckt ist. */
  const uncovered = () => {
    const full = rects.filter(([x, , w]) => x <= 0 && x + w >= VIEW_W).map(([, y, , h]) => [y, y + h]).sort((a, b) => a[0] - b[0]);
    let reach = 0;
    let gap = 0;
    for (const [a, b] of full) {
      if (a > reach) gap += a - reach;
      reach = Math.max(reach, b);
    }
    return gap + Math.max(0, VIEW_H - reach);
  };
  return { ctx, uncovered };
}

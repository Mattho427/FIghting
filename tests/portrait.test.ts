import { drawHud, newHudState } from '../src/render/hud';
import { drawPortrait } from '../src/render/portrait';
import type { FigureLook } from '../src/render/figure';
import { createMatch } from '../src/sim/match';
import { fakeCtx } from './fakecanvas';

const look = (m = createMatch('boxing', 'bjj', 1), side = 0, bruise = 0): FigureLook => ({
  outfit: m.fighters[side].style.outfit,
  colors: m.fighters[side].colors,
  bruise,
});

describe('porträt', () => {
  test('porträt: zeichnet beschnitten auf einen kreis', () => {
    const f = fakeCtx();
    drawPortrait(f.ctx, 72, 58, 30, look(), 1);
    expect(f.calls.clip).toBeGreaterThan(0);
    expect(f.draws()).toBeGreaterThan(0);
  });

  test('porträt: schwellungen ändern das bild', () => {
    const a = fakeCtx();
    const b = fakeCtx();
    drawPortrait(a.ctx, 72, 58, 30, look(undefined, 0, 0), 1);
    drawPortrait(b.ctx, 72, 58, 30, look(undefined, 0, 1), 1);
    expect(a.sum()).not.toBe(b.sum());
  });
});

describe('anzeige', () => {
  test('anzeige: mit looks zwei porträts', () => {
    const m = createMatch('boxing', 'bjj', 1);
    const hud = newHudState(['A', 'B']);
    hud.looks = [look(m, 0), look(m, 1)];
    const f = fakeCtx();
    drawHud(f.ctx, m, hud, 0);
    expect(f.calls.clip).toBe(2);
  });

  test('anzeige: ohne looks kein porträt und kein absturz', () => {
    const m = createMatch('boxing', 'bjj', 1);
    const f = fakeCtx();
    expect(() => drawHud(f.ctx, m, newHudState(['A', 'B']), 0)).not.toThrow();
    expect(f.calls.clip ?? 0).toBe(0);
  });

  test('anzeige: schadens-nachlauf bleibt', () => {
    const m = createMatch('boxing', 'bjj', 1);
    m.fighters[1].health = 40;
    const hud = newHudState(['A', 'B']);
    const f = fakeCtx();
    const styles: string[] = [];
    const ctx = new Proxy(f.ctx, {
      set(t, k, v) {
        if (k === 'fillStyle' && typeof v === 'string') styles.push(v);
        (t as unknown as Record<string, unknown>)[k as string] = v;
        return true;
      },
    });
    drawHud(ctx, m, hud, 0);
    expect(hud.ghostHealth[1]).toBeGreaterThan(40);
    expect(styles).toContain('rgba(255,255,255,0.55)');
  });
});

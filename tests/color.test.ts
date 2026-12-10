import { labelColor, luminance } from '../src/render/color';
import { STYLE_ORDER, getStyle } from '../src/sim/styles';

describe('farben', () => {
  test('luminanz: schwarz 0, weiß 1', () => {
    expect(luminance('#000000')).toBe(0);
    expect(luminance('#ffffff')).toBeCloseTo(1);
  });

  test('stil-kennfarbe ist auf dunklem grund lesbar, für normal- und ausweichfarben', () => {
    for (const id of STYLE_ORDER) {
      const s = getStyle(id);
      const normal = { topColor: s.outfit.topColor, bottomColor: s.outfit.bottomColor, accent: s.outfit.accent };
      for (const c of [normal, s.altColors]) expect(luminance(labelColor(c)), id).toBeGreaterThan(0.3);
    }
  });
});

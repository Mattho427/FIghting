import { drawFigure, fightLook } from '../src/render/figure';
import { STANCES } from '../src/render/poses';
import { solvePose } from '../src/render/skeleton';
import { STYLES } from '../src/sim/styles';
import type { MatchResult } from '../src/sim/types';
import { FightScreen, quickSetup, resultLines } from '../src/ui/screens';
import { fakeCtx } from './fakecanvas';

const result = (r: Partial<MatchResult>): MatchResult => ({ winner: 0, method: 'Entscheidung', round: 3, timeTicks: 7200, detail: '', ...r });

describe('anzeige ringregeln', () => {
  test('ergebnis: geteilte entscheidung zeigt drei zettel mit namen', () => {
    const lines = resultLines(result({ detail: 'geteilt 29:28, 28:29, 29:28', cards: [[29, 28], [28, 29], [29, 28]] }));
    expect(lines[0]).toBe('PUNKTENTSCHEIDUNG – GETEILT');
    expect(lines[1]).toBe('Okafor 29:28  ·  Weber 28:29  ·  Lindqvist 29:28');
    const draw = resultLines(result({ winner: null, method: 'Unentschieden', detail: 'Mehrheits-Unentschieden 29:28, 28:28, 28:28', cards: [[29, 28], [28, 28], [28, 28]] }));
    expect(draw[0]).toBe('PUNKTGLEICH – MEHRHEIT');
  });

  test('ergebnis: k.o. zeigt keine zettel', () => {
    const lines = resultLines(result({ method: 'KO', round: 2, detail: 'Niedergeschlagen' }));
    expect(lines).toEqual(['KO – Niedergeschlagen']);
    const doc = resultLines(result({ method: 'TKO', round: 2, detail: 'Ringarzt bricht ab (Cut)' }));
    expect(doc).toEqual(['TKO – Ringarzt bricht ab (Cut)']);
  });

  test('bild: cut färbt das gesicht', () => {
    const style = STYLES.boxing!;
    const j = solvePose(STANCES.boxing, 600, 600, 1);
    const draws = (cut: number) => {
      const f = fakeCtx();
      drawFigure(f.ctx, j, { outfit: style.outfit, colors: { topColor: style.outfit.topColor, bottomColor: style.outfit.bottomColor, accent: style.outfit.accent }, ...fightLook({ stamina: 100, health: 100, cut }) });
      return f.draws();
    };
    expect(draws(100)).toBeGreaterThan(draws(0));
    expect(fightLook({ stamina: 100, health: 100, cut: 50 }).cut).toBe(0.5);
  });

  test('pause: zeigt den rat der ecke', () => {
    const s = new FightScreen(quickSetup('boxing', 'judo', 2));
    s.match.phase = 'roundBreak';
    s.match.breakTicks = 100;
    s.captureFigures();
    const f = fakeCtx();
    s.draw(f.ctx);
    expect(f.texts.some((t) => t.startsWith('ECKE: '))).toBe(true);
    expect(f.texts.some((t) => t.startsWith('Punkte'))).toBe(false);
  });
});

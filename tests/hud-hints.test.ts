import { controlHints, drawControlHints, drawHud, newHudState } from '../src/render/hud';
import { defenseZoneStart, enterGround } from '../src/sim/ground';
import { enterClinch } from '../src/sim/grapple';
import { createMatch } from '../src/sim/match';
import type { GroundPosition, Match, Side, StyleId } from '../src/sim/types';
import { fakeCtx } from './fakecanvas';

const labels = (m: Match) => controlHints(m, 0).map((h) => h.label);
const keysFor = (m: Match, label: string) => controlHints(m, 0).find((h) => h.label === label)?.keys;

function ground(a: StyleId, b: StyleId, top: Side, pos: GroundPosition): Match {
  const m = createMatch(a, b, 1);
  enterGround(m, top, pos, 1);
  return m;
}

describe('hinweisleiste', () => {
  test('stand: fünf hinweise, takedown-pfeil folgt der blickrichtung', () => {
    const m = createMatch('boxing', 'bjj', 1);
    expect(controlHints(m, 0)).toHaveLength(5);
    expect(keysFor(m, 'Takedown')).toEqual(['D', 'I']);
    expect(keysFor(m, 'Clinch')).toEqual(['I']);
    m.fighters[0].facing = -1;
    expect(keysFor(m, 'Takedown')).toEqual(['A', 'I']);
  });

  test('tastenleiste im stand zeigt seitschritt, und sie passt in die breite', () => {
    const m = createMatch('boxing', 'bjj', 1);
    expect(keysFor(m, 'Seitschritt')).toEqual(['LEER', 'W/S']);
    // im Clinch gibt es keinen Seitschritt
    const c = createMatch('boxing', 'bjj', 1);
    enterClinch(c);
    expect(labels(c)).not.toContain('Seitschritt');
    // gezeichnet bleibt die Leiste mit Rand im Bild
    const f = fakeCtx();
    const xs: number[] = [];
    (f.ctx as unknown as { fillRect: (x: number, y: number, w: number) => void }).fillRect = (x: number, _y: number, w: number) => {
      xs.push(x, x + w);
    };
    // Textbreite grob wie im Browser (15px-Schrift)
    (f.ctx as unknown as { measureText: (t: string) => { width: number } }).measureText = (t: string) => ({ width: t.length * 8 });
    drawControlHints(f.ctx, controlHints(m, 0), 700);
    expect(Math.min(...xs)).toBeGreaterThan(20);
    expect(Math.max(...xs)).toBeLessThan(1260);
  });

  test('clinch: judo wirft, boxer macht takedown, ↑ löst', () => {
    const judo = createMatch('judo', 'boxing', 1);
    enterClinch(judo);
    expect(labels(judo)).toContain('Wurf');
    const box = createMatch('boxing', 'judo', 1);
    enterClinch(box);
    expect(labels(box)).toContain('Takedown');
    expect(keysFor(box, 'lösen (halten)')).toEqual(['W']);
    expect(controlHints(box, 0).length).toBeLessThanOrEqual(4);
  });

  test('boden: bjj unten in der guard zeigt sweep und triangle, nie mehr als 4', () => {
    const m = ground('bjj', 'boxing', 1, 'closedGuard');
    expect(keysFor(m, 'Sweep')).toEqual(['I']);
    expect(keysFor(m, 'Triangle')).toEqual(['L']);
    expect(controlHints(m, 0).length).toBeLessThanOrEqual(4);
    const top = ground('bjj', 'boxing', 0, 'mount');
    expect(labels(top)).toEqual(['Pass', 'halten: Druck', 'Armbar', 'Schläge']);
  });

  test('boden: unten im mount steht befreien, kein aufstehen', () => {
    const m = ground('boxing', 'bjj', 1, 'mount');
    expect(labels(m)).toContain('Befreien');
    expect(labels(m)).not.toContain('Aufstehen');
  });

  test('abwehrzone: zu früh und leertaste werden angezeigt', () => {
    const m = ground('boxing', 'bjj', 1, 'closedGuard');
    m.ground!.pending = { by: 1, kind: 'sweep', dirKey: 'left', frame: 2, window: 26, defense: 'early' };
    const early = fakeCtx();
    drawHud(early.ctx, m, newHudState(['A', 'B']), 0);
    expect(early.texts).toContain('ZU FRÜH');
    m.ground!.pending = { by: 1, kind: 'sweep', dirKey: 'left', frame: defenseZoneStart(26), window: 26, defense: null };
    const now = fakeCtx();
    drawHud(now.ctx, m, newHudState(['A', 'B']), 0);
    expect(now.texts).toContain('LEERTASTE!');
  });
});

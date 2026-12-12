import { emptyButtons, type Buttons, type Intent } from '../src/core/input';
import { FITNESS_INTRO, beatGap, createSession, type FitnessSession } from '../src/fitness/sessions';

function press(keys: Partial<Buttons>): Intent {
  return { held: { ...emptyButtons(), ...keys }, pressed: { ...emptyButtons(), ...keys } };
}
const NONE = press({});

/** Läuft bis done; `at(s, tick)` liefert die Tasten für den Schritt, der Tick `tick` wird. */
function drive(s: FitnessSession, at: (s: FitnessSession, tick: number) => Partial<Buttons> | null): void {
  for (let n = 0; n < 5000 && !s.done; n++) {
    const k = at(s, s.tick + 1);
    s.step(k ? press(k) : NONE);
  }
  expect(s.done).toBe(true);
}

const onBeat = (s: FitnessSession, tick: number) => (s.nextBeat() === tick ? { [s.expected()]: true } : null);

describe('fitness-taktspiele', () => {
  test('kraft: 12 beats, abstand von 70 auf 45', () => {
    const s = createSession('lift');
    expect(s.beats).toHaveLength(12);
    expect(s.beats[0]).toBe(FITNESS_INTRO);
    expect(s.beats[1] - s.beats[0]).toBe(70);
    expect(s.beats[11] - s.beats[10]).toBe(45);
  });

  test('kraft: J genau auf jedem beat gibt 5 sterne', () => {
    const s = createSession('lift');
    drive(s, onBeat);
    expect(s.good).toBe(12);
    expect(s.result().stars).toBe(5);
  });

  test('kraft: nichts drücken gibt 1 stern und endet', () => {
    const s = createSession('lift');
    drive(s, () => null);
    expect(s.result()).toMatchObject({ stars: 1, hits: 0, misses: 12 });
  });

  test('kraft: jeden tick J (hämmern) gibt höchstens 2 sterne', () => {
    const s = createSession('lift');
    let on = false;
    drive(s, () => ((on = !on) ? { light: true } : null));
    expect(s.result().stars).toBeLessThanOrEqual(2);
  });

  test('kardio: ← und → abwechselnd auf jedem beat gibt 5 sterne, tempo steigt', () => {
    const s = createSession('run');
    expect(s.beats[1] - s.beats[0]).toBe(24);
    expect(s.beats[s.beats.length - 1] - s.beats[s.beats.length - 2]).toBeLessThanOrEqual(15);
    expect(s.beats[s.beats.length - 1]).toBeLessThanOrEqual(FITNESS_INTRO + 1200);
    expect(s.expected()).toBe('left');
    drive(s, onBeat);
    expect(s.good).toBe(s.beats.length);
    expect(s.result().stars).toBe(5);
  });

  test('kardio: immer nur ← zählt jeden zweiten beat als fehler', () => {
    const s = createSession('run');
    drive(s, (ss, tick) => (ss.nextBeat() === tick ? { left: true } : null));
    expect(s.bad).toBeGreaterThanOrEqual(s.beats.length / 2 - 1);
    expect(s.result().stars).toBeLessThanOrEqual(3);
  });

  test('fenster: 8 ticks daneben zählt noch, 9 nicht', () => {
    const late = (off: number) => {
      const s = createSession('lift');
      const b = s.beats[0];
      drive(s, (_ss, tick) => (tick === b + off ? { light: true } : null));
      return s.good;
    };
    expect(late(8)).toBe(1);
    expect(late(-8)).toBe(1);
    expect(late(9)).toBe(0);
    expect(late(-9)).toBe(0);
  });
});

test('beatGap: abstand der anstehenden takte, nach dem letzten takt bleibt der letzte abstand', () => {
  const run = createSession('run');
  const b = run.beats;
  expect(beatGap(b, 0)).toBe(b[1] - b[0]);
  expect(beatGap(b, b[5] - 1)).toBe(b[5] - b[4]);
  const last = b[b.length - 1] - b[b.length - 2];
  expect(beatGap(b, b[b.length - 1] + 20)).toBe(last);
  expect(last).toBeLessThan(b[1] - b[0]);
});

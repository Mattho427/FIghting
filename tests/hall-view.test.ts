import { afterEach, describe, expect, test } from 'vitest';
import { RecordingSink, setSound } from '../src/audio/sound';
import { STYLES } from '../src/sim/styles';
import { BODY, BORED, CUT, DOWN, GENERAL, ROAR, SLAM } from '../src/ui/hall';
import { FightScreen, PROMOTER_TICKS, promoterLine, quickSetup, type FightSetup } from '../src/ui/screens';
import { fakeCtx } from './fakecanvas';
import { FakeKeys, step } from './uikeys';

const textsOf = (s: FightScreen): string => {
  const f = fakeCtx();
  s.draw(f.ctx);
  return f.texts.join(' | ');
};

function career(): FightSetup {
  return { p1: STYLES.boxing, p2: STYLES.muaythai, seed: 3, names: ['DU', 'KARL KRUG'], callNames: ['KIM', '„KRALLE“'], mode: 'career', onEnd: () => null as never };
}

afterEach(() => setSound(null));

describe('der promoter', () => {
  test('ruft erst die halle, dann beide namen', () => {
    const names: [string, string] = ['KIM', '„KRALLE“'];
    expect(promoterLine(0, names)).toEqual({ small: 'LEUTE! HEUTE NACHT HIER UNTEN:', big: '' });
    expect(promoterLine(60, names)).toEqual({ small: 'IN DIESER ECKE …', big: 'KIM!' });
    expect(promoterLine(130, names)).toEqual({ small: 'UND DA DRÜBEN …', big: '„KRALLE“!' });
    expect(promoterLine(PROMOTER_TICKS, names)).toBeNull();
  });

  test('karrierekampf: promoter, die halle brüllt zweimal, dann runde 1 und eine glocke', () => {
    const rec = new RecordingSink();
    setSound(rec);
    const k = new FakeKeys();
    const s = new FightScreen(career());
    expect(textsOf(s)).toContain('LEUTE! HEUTE NACHT HIER UNTEN:');
    step(s, k, 60);
    expect(textsOf(s)).toContain('KIM!');
    step(s, k, 70);
    expect(textsOf(s)).toContain('„KRALLE“!');
    step(s, k, PROMOTER_TICKS - 130);
    expect(textsOf(s)).toContain('RUNDE 1');
    expect(rec.played.filter((c) => c === 'roar')).toHaveLength(2);
    step(s, k, 112);
    expect(rec.played.filter((c) => c === 'bell')).toHaveLength(1);
    expect(s.match.tick).toBeGreaterThan(0);
  });

  test('enter überspringt den promoter, die glocke kommt einmal', () => {
    const rec = new RecordingSink();
    setSound(rec);
    const k = new FakeKeys();
    const s = new FightScreen(career());
    step(s, k, 10);
    k.press('Enter');
    step(s, k, 1);
    expect(textsOf(s)).toContain('RUNDE 1');
    expect(textsOf(s)).not.toContain('IN DIESER ECKE …');
    step(s, k, 112);
    expect(rec.played.filter((c) => c === 'bell')).toHaveLength(1);
    expect(s.match.tick).toBeGreaterThan(0);
  });

  test('schnellkampf: kein promoter', () => {
    const k = new FakeKeys();
    const s = new FightScreen(quickSetup('boxing', 'judo', 2));
    expect(textsOf(s)).toContain('RUNDE 1');
    expect(textsOf(s)).not.toContain('LEUTE!');
    step(s, k, 112);
    expect(s.match.tick).toBeGreaterThan(0);
  });

  test('sehr lange namen bleiben im bild', () => {
    const s = new FightScreen({ ...career(), callNames: ['KIM', 'X'.repeat(80)] });
    step(s, new FakeKeys(), 130);
    const f = fakeCtx();
    const widths: unknown[] = [];
    const orig = f.ctx.fillText.bind(f.ctx);
    (f.ctx as unknown as { fillText: (...a: unknown[]) => void }).fillText = (...a: unknown[]) => {
      if (String(a[0]).startsWith('XXXX')) widths.push(a[3]);
      orig(a[0] as string, a[1] as number, a[2] as number);
    };
    s.draw(f.ctx);
    expect(widths.length).toBeGreaterThan(0);
    expect(widths.every((w) => typeof w === 'number' && w <= 1200)).toBe(true);
  });
});

describe('die halle im kampf', () => {
  test('aus dem publikum kommen zurufe', () => {
    const k = new FakeKeys();
    const s = new FightScreen(quickSetup('boxing', 'kickboxing', 6));
    const all = [...BORED, ...ROAR, ...DOWN, ...SLAM, ...CUT, ...BODY, ...GENERAL];
    let seen = false;
    for (let i = 0; i < 80 && !seen; i++) {
      step(s, k, 30);
      const t = textsOf(s);
      seen = all.some((x) => t.includes(x));
    }
    expect(seen).toBe(true);
  });

  test('sparring und kulisse: keine halle', () => {
    const spar = new FightScreen({ ...quickSetup('boxing', 'judo', 2), mode: 'sparring' });
    const scene = new FightScreen({ ...quickSetup('boxing', 'judo', 2), scene: () => {} });
    expect((spar as unknown as { hall: unknown }).hall).toBeNull();
    expect((scene as unknown as { hall: unknown }).hall).toBeNull();
  });

  test('brüllt die halle, springt die vordere reihe auf', () => {
    const k = new FakeKeys();
    const s = new FightScreen(quickSetup('boxing', 'judo', 2));
    step(s, k, 112);
    (s as unknown as { hall: unknown }).hall = { step: () => [{ kind: 'roar', power: 1, pan: 0 }], roared: true, shouts: [] };
    step(s, k, 1);
    expect(s.cheer).toBeGreaterThan(0.85);
  });
});

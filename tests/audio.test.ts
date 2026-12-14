import { describe, expect, test } from 'vitest';
import { cuesFor, type Cue } from '../src/audio/cues';
import { PATTERNS, SCENES, sceneFor, type Scene } from '../src/audio/music';
import { VOLUME_LEVELS, loadVolume, nextVolume, saveVolume, volumeLabel } from '../src/audio/settings';
import { RecordingSink, setSound, sound } from '../src/audio/sound';
import { applyHit } from '../src/sim/damage';
import { createMatch } from '../src/sim/match';
import { STYLES } from '../src/sim/styles';
import type { MatchEvent } from '../src/sim/types';

const kinds = (cs: Cue[]) => cs.map((c) => c.kind);

describe('töne aus kampf-ereignissen', () => {
  test('treffer bringt die schlagart mit', () => {
    const m = createMatch('muaythai', 'boxing', 1);
    const kick = Object.values(STYLES.muaythai.moves).find((mv) => mv.kind === 'kick')!;
    applyHit(m, 0, kick, 1, { blocked: false, counter: false });
    expect(m.events.at(-1)!.strike).toBe('kick');
  });

  test('seitschritt klingt nach schleifendem fuß', () => {
    expect(kinds(cuesFor([{ type: 'sidestep', side: 0, x: 600 }]))).toEqual(['shuffle']);
  });

  test('schlag, tritt, block, fehlschlag klingen verschieden', () => {
    const ev: MatchEvent[] = [
      { type: 'hit', side: 0, strike: 'punch', strength: 4, x: 640 },
      { type: 'hit', side: 0, strike: 'kick', strength: 8, x: 640 },
      { type: 'block', side: 1, strike: 'punch', strength: 1, x: 640 },
      { type: 'whiff', side: 0, x: 640 },
    ];
    expect(kinds(cuesFor(ev))).toEqual(['punch', 'kick', 'block', 'whiff']);
  });

  test('stärkere treffer sind lauter, konter knallt extra', () => {
    const [weak] = cuesFor([{ type: 'hit', side: 0, strike: 'punch', strength: 2 }]);
    const [hard] = cuesFor([{ type: 'hit', side: 0, strike: 'punch', strength: 12 }]);
    expect(hard.power).toBeGreaterThan(weak.power);
    expect(hard.power).toBeLessThanOrEqual(1);
    expect(kinds(cuesFor([{ type: 'counter', side: 0, strike: 'punch', strength: 6 }]))).toEqual(['punch', 'cheer']);
  });

  test('links und rechts: pan folgt der position', () => {
    const [l] = cuesFor([{ type: 'hit', side: 0, strike: 'punch', strength: 4, x: 100 }]);
    const [r] = cuesFor([{ type: 'hit', side: 0, strike: 'punch', strength: 4, x: 1180 }]);
    expect(l.pan).toBeLessThan(0);
    expect(r.pan).toBeGreaterThan(0);
  });

  test('gong, takedown, niederschlag, aufgabe, ko', () => {
    expect(kinds(cuesFor([{ type: 'roundStart' }]))).toEqual(['bell']);
    expect(kinds(cuesFor([{ type: 'roundEnd' }]))).toEqual(['bellEnd']);
    expect(kinds(cuesFor([{ type: 'takedown', side: 0 }]))).toEqual(['slam']);
    expect(kinds(cuesFor([{ type: 'throw', side: 0 }]))).toEqual(['slam']);
    expect(kinds(cuesFor([{ type: 'knockdown', side: 0 }]))).toEqual(['slam', 'ooh']);
    expect(kinds(cuesFor([{ type: 'tap', side: 0 }]))).toEqual(['tap', 'cheer']);
    expect(kinds(cuesFor([{ type: 'ko', side: 0 }]))).toEqual(['bellEnd', 'cheer']);
    expect(kinds(cuesFor([{ type: 'decision', side: 0 }]))).toEqual(['bellEnd', 'cheer']);
  });

  test('stille ereignisse bleiben still', () => {
    expect(cuesFor([{ type: 'position' }, { type: 'defended' }])).toEqual([]);
  });
});

describe('musik', () => {
  test('jeder bildschirm hat eine szene', () => {
    const map: [string, string | undefined, Scene][] = [
      ['title', undefined, 'title'], ['slots', undefined, 'title'], ['create', undefined, 'title'],
      ['hub', undefined, 'street'], ['ranking', undefined, 'street'], ['morning', undefined, 'home'], ['home', undefined, 'home'],
      ['locker', undefined, 'home'], ['gym', undefined, 'gym'], ['drill', undefined, 'gym'], ['lesson', undefined, 'gym'], ['sparringResult', undefined, 'gym'],
      ['fight', 'sparring', 'gym'], ['fight', 'quick', 'fight'], ['fight', 'underground', 'fight'], ['fight', 'career', 'night'],
      ['fightnight', undefined, 'night'], ['select', undefined, 'fight'], ['result', undefined, 'fight'], ['underground', undefined, 'street'],
    ];
    for (const [name, mode, scene] of map) expect(sceneFor(name, mode), `${name}/${mode}`).toBe(scene);
    expect(sceneFor('unbekannt')).toBe('street');
  });

  test('muster sind gültig: tempo, takt, tonhöhen', () => {
    for (const s of SCENES) {
      const p = PATTERNS[s];
      expect(p.bpm, s).toBeGreaterThanOrEqual(60);
      expect(p.bpm, s).toBeLessThanOrEqual(140);
      expect(p.steps % 16, s).toBe(0);
      expect(p.notes.length, s).toBeGreaterThan(0);
      for (const n of p.notes) {
        expect(n.step, s).toBeGreaterThanOrEqual(0);
        expect(n.step, s).toBeLessThan(p.steps);
        if (n.pitch !== undefined) expect(n.pitch, s).toBeGreaterThan(20);
      }
    }
  });

  test('zu hause ohne trommeln, kampfabend mit trommeln', () => {
    expect(PATTERNS.home.notes.some((n) => n.inst === 'kick' || n.inst === 'snare' || n.inst === 'tom')).toBe(false);
    expect(PATTERNS.night.notes.some((n) => n.inst === 'tom')).toBe(true);
  });
});

describe('lautstärke', () => {
  class Mem {
    v = new Map<string, string>();
    getItem(k: string) { return this.v.get(k) ?? null; }
    setItem(k: string, val: string) { this.v.set(k, val); }
  }

  test('M schaltet laut → leise → aus → laut', () => {
    expect(VOLUME_LEVELS).toEqual(['laut', 'leise', 'aus']);
    expect(nextVolume('laut')).toBe('leise');
    expect(nextVolume('leise')).toBe('aus');
    expect(nextVolume('aus')).toBe('laut');
    expect(volumeLabel('leise')).toBe('TON: LEISE');
  });

  test('wird gemerkt, kaputte werte heißen laut, ohne speicher kein absturz', () => {
    const st = new Mem();
    expect(loadVolume(st)).toBe('laut');
    saveVolume(st, 'aus');
    expect(loadVolume(st)).toBe('aus');
    st.setItem('underground-fight.audio', 'quatsch');
    expect(loadVolume(st)).toBe('laut');
    expect(loadVolume(null)).toBe('laut');
    expect(() => saveVolume(null, 'aus')).not.toThrow();
    const broken = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
    expect(loadVolume(broken)).toBe('laut');
    expect(() => saveVolume(broken, 'aus')).not.toThrow();
  });
});

describe('tonausgabe', () => {
  test('ohne einbau ist alles still und stürzt nicht ab', () => {
    expect(() => sound().cues([{ kind: 'punch', power: 1, pan: 0 }])).not.toThrow();
    expect(() => sound().scene('fight', 0.5)).not.toThrow();
  });

  test('aufnehmende ausgabe merkt sich töne und szenen', () => {
    const rec = new RecordingSink();
    setSound(rec);
    sound().cues([{ kind: 'bell', power: 1, pan: 0 }]);
    sound().scene('night', 0.8);
    expect(rec.played).toEqual(['bell']);
    expect(rec.lastScene).toBe('night');
    expect(rec.crowd).toBe(0.8);
    setSound(null);
  });
});

test('übungen im gym klingen auch: pratzen geben schlag-geräusche', async () => {
  const { createDrill } = await import('../src/drills/core');
  const { scaleStyle } = await import('../src/sim/scale');
  const { LINES, perfectBot, runDrill } = await import('./drillbot');
  const rec = new RecordingSink();
  setSound(rec);
  try {
    const d = createDrill('pads', scaleStyle(STYLES.boxing, 0.45), STYLES.boxing, 7, LINES);
    runDrill(d, perfectBot(), 1500);
    expect(rec.played).toContain('punch');
  } finally {
    setSound(null);
  }
});

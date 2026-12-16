import { describe, expect, test } from 'vitest';
import type { Intent } from '../src/core/input';
import { Lesson, type LessonStepId } from '../src/drills/lesson';
import { GYMS } from '../src/gyms/data';
import { STYLES, STYLE_ORDER } from '../src/sim/styles';
import type { GymStyleId, MatchEvent, StyleId } from '../src/sim/types';
import { intent } from './helpers';
import { bot } from './lessonbot';

const make = (style: StyleId = 'kickboxing', gym: GymStyleId = 'kickboxing') => new Lesson(STYLES[style], STYLES[gym], 7, GYMS[gym].trainer.lines);

function driveTo(l: Lesson, id: LessonStepId, limit = 6000): void {
  for (let i = 0; i < limit && l.current !== id && !l.done; i++) l.step(bot(l));
  expect(l.current).toBe(id);
}

function hold(l: Lesson, n: number, i: Intent | ((l: Lesson) => Intent)): void {
  for (let k = 0; k < n && !l.done; k++) l.step(typeof i === 'function' ? i(l) : i);
}

describe('erster abend', () => {
  test('feste reihenfolge der schritte', () => {
    expect(make().steps).toEqual(['walkIn', 'walkOut', 'block', 'jab', 'heavy', 'kick', 'sprawl', 'clinch', 'breakClinch', 'takedown', 'standUp']);
    expect(make().current).toBe('walkIn');
  });

  test('rangehen, dann rausgehen', () => {
    const l = make();
    hold(l, 400, intent({ right: true }));
    expect(l.current).toBe('walkOut');
    hold(l, 400, intent({ left: true }));
    expect(l.current).toBe('block');
  });

  test('blocken: nur geblockte schläge des trainers zählen, ohne deckung wird man getroffen', () => {
    const l = make();
    driveTo(l, 'block');
    let landed = 0;
    for (let i = 0; i < 400; i++) {
      l.step(intent());
      landed += l.match.events.filter((e: MatchEvent) => e.type === 'hit' && e.side === 1).length;
    }
    expect(landed).toBeGreaterThan(0);
    expect(l.progress).toBe(0);
    expect(l.me.health).toBeGreaterThanOrEqual(30);
    hold(l, 900, intent({ block: true }));
    expect(l.current).toBe('jab');
  });

  test('jab: nur j zählt, greifen tut nichts', () => {
    const l = make();
    driveTo(l, 'jab');
    for (let i = 0; i < 200; i++) l.step(i % 25 === 0 ? intent({}, { grab: true }) : intent());
    expect(l.match.phase).toBe('distance');
    for (let i = 0; i < 200; i++) l.step(i % 40 === 0 ? intent({}, { heavy: true }) : intent());
    expect(l.progress).toBe(0);
    hold(l, 300, (x) => (x.tick % 30 === 0 ? intent({}, { light: true }) : intent()));
    expect(l.current).toBe('heavy');
  });

  test('sprawl zu spät: er bringt dich runter, dann geht es im stand weiter', () => {
    const l = make();
    driveTo(l, 'sprawl');
    let down = false;
    for (let i = 0; i < 600 && !down; i++) {
      l.step(intent());
      if (l.match.events.some((e: MatchEvent) => e.type === 'takedown' && e.side === 1)) down = true;
    }
    expect(down).toBe(true);
    expect(l.progress).toBe(0);
    hold(l, 100, intent());
    expect(l.match.phase).toBe('distance');
    expect(l.current).toBe('sprawl');
    driveTo(l, 'clinch');
  });

  test('sprawl: wer zurückweicht, bekommt trotzdem wieder einen schuss (kein hängenbleiben)', () => {
    const l = make();
    driveTo(l, 'sprawl');
    hold(l, 240, intent({ left: true }));
    let shots = 0;
    for (let i = 0; i < 2000; i++) {
      l.step(intent());
      shots += l.match.events.filter((e: MatchEvent) => (e.type === 'takedown' || e.type === 'sprawl') && e.side !== undefined).length;
    }
    expect(shots).toBeGreaterThanOrEqual(2);
  });

  test('clinch, lösen, eigener takedown, aufstehen', () => {
    const l = make();
    driveTo(l, 'breakClinch');
    expect(l.match.phase).toBe('clinch');
    driveTo(l, 'takedown');
    driveTo(l, 'standUp');
    expect(l.match.phase).toBe('ground');
    expect(l.match.ground!.top).toBe(0);
    hold(l, 600, bot);
    expect(l.done).toBe(true);
  });

  test.each(STYLE_ORDER)('%s kommt mit einem anfänger durch den abend', (style) => {
    const l = make(style);
    let low = 100;
    for (let i = 0; i < 9000 && !l.done; i++) {
      l.step(bot(l));
      low = Math.min(low, l.me.health);
    }
    expect(l.done).toBe(true);
    expect(low).toBeGreaterThanOrEqual(30);
  });

  test('aufgabe nennt tasten und touch-knopf, l-technik mit namen aus dem stil', () => {
    const l = make('boxing');
    driveTo(l, 'block');
    expect(l.task().keys).toContain('LEERTASTE');
    expect(l.task().keys).toContain('BLOCK');
    driveTo(l, 'kick');
    expect(l.task().text).toContain(STYLES.boxing.moves.l!.name);
  });

  test('lange ohne fortschritt: der trainer sagt es noch einmal', () => {
    const l = make();
    driveTo(l, 'jab');
    hold(l, 200, intent());
    expect(l.trainerLine).toBeNull();
    hold(l, 800, intent());
    expect(l.trainerLine).not.toBeNull();
  });
});

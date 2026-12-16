import { describe, expect, test } from 'vitest';
import { LESSON_DONE_LINE } from '../src/drills/lesson';
import { createContext } from '../src/ui/context';
import { CreateScreen } from '../src/ui/create';
import { createProfile, defaultAppearance } from '../src/progress/profile';
import { LessonScreen } from '../src/ui/lesson';
import type { Screen } from '../src/ui/screens';
import { TitleScreen } from '../src/ui/title';
import { fakeCtx } from './fakecanvas';
import { bot } from './lessonbot';
import { FakeKeys, Marker, MemoryStore, key, step } from './uikeys';

const texts = (s: Screen) => {
  const c = fakeCtx();
  s.draw(c.ctx);
  return c.texts;
};

function finished(): { s: LessonScreen; k: FakeKeys } {
  const s = LessonScreen.guest(() => new Marker('next'), 7);
  const k = new FakeKeys();
  for (let i = 0; i < 9000 && !s.lesson.done; i++) s.lesson.step(bot(s.lesson));
  step(s, k);
  return { s, k };
}

describe('erster abend: bildschirm', () => {
  test('zeigt titel, schritt, aufgabe mit tasten und den satz des trainers', () => {
    const s = LessonScreen.guest(() => new Marker('next'), 7);
    const t = texts(s).join(' ');
    expect(t).toContain('ERSTER ABEND');
    expect(t).toContain(`Schritt 1 von ${s.lesson.steps.length}`);
    expect(t).toContain('Geh zum Trainer');
    expect(t).toContain('D halten');
    expect(t).toContain('Komm her zu mir');
  });

  test('in jedem schritt zeichnen ohne fehler', () => {
    const s = LessonScreen.guest(() => new Marker('next'), 7);
    const seen = new Set<string>();
    for (let i = 0; i < 9000 && !s.lesson.done; i++) {
      s.lesson.step(bot(s.lesson));
      const c = s.lesson.current;
      if (c && !seen.has(c)) {
        seen.add(c);
        expect(texts(s).join(' ')).toContain(s.lesson.task().text);
      }
    }
    expect(seen.size).toBe(s.lesson.steps.length);
  });

  test('esc überspringt den abend', () => {
    const s = LessonScreen.guest(() => new Marker('next'), 7);
    const k = new FakeKeys();
    expect(key(s, k, 'Escape').name).toBe('next');
  });

  test('am ende: geschafft, abschlusssatz, enter geht weiter', () => {
    const { s, k } = finished();
    expect(s.controls).toBe('menu');
    const t = texts(s).join(' ');
    expect(t).toContain('ERSTER ABEND GESCHAFFT');
    expect(t).toContain(LESSON_DONE_LINE);
    expect(key(s, k, 'Enter').name).toBe('lesson');
    step(s, k, 40);
    expect(key(s, k, 'Enter').name).toBe('next');
  });

  test('während der schritte gilt die aktions-belegung', () => {
    const s = LessonScreen.guest(() => new Marker('next'), 7);
    expect(s.name).toBe('lesson');
    expect(s.controls).toBe('action');
  });
});

describe('erster abend: einbau', () => {
  test('neuer kämpfer: erst der erste abend im eigenen gym, danach der erste morgen', () => {
    const ctx = createContext(new MemoryStore(), [null, null, null]);
    const k = new FakeKeys();
    let s = step(new TitleScreen(ctx, () => new Marker('morning')), k);
    s = key(s, k, 'Enter');
    s = key(s, k, 'Enter');
    k.type('Mia');
    s = step(s, k);
    s = key(s, k, 'Enter');
    s = key(s, k, 'ArrowRight');
    for (let i = 0; i < 7 && s.name === 'create'; i++) s = key(s, k, 'Enter');
    expect(s.name).toBe('lesson');
    expect((s as LessonScreen).gym).toBe('kickboxing');
    expect(key(s, k, 'Escape').name).toBe('morning');
  });

  test('aussehen ändern startet keinen ersten abend', () => {
    const p = createProfile('Alt', 'judo', defaultAppearance('judo'), 'p1');
    const ctx = createContext(new MemoryStore([p, null, null]), [p, null, null]);
    ctx.active = 0;
    const k = new FakeKeys();
    let s: Screen = CreateScreen.editAppearance(ctx, p, () => new Marker('locker'));
    for (let i = 0; i < 8 && s.name === 'create'; i++) s = key(s, k, 'Enter');
    expect(s.name).toBe('locker');
  });

  test('titelbild: ERSTER ABEND startet den abend, esc führt zurück', () => {
    const ctx = createContext(new MemoryStore(), [null, null, null]);
    const k = new FakeKeys();
    let s: Screen = new TitleScreen(ctx, () => new Marker('morning'));
    expect(texts(s)).toContain('ERSTER ABEND');
    s = key(s, k, 'ArrowDown');
    s = key(s, k, 'ArrowDown');
    s = key(s, k, 'Enter');
    expect(s.name).toBe('lesson');
    s = key(s, k, 'Escape');
    expect(s.name).toBe('title');
  });
});

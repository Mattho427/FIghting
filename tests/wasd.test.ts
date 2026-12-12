import { expect, test } from 'vitest';
import { isNavKey } from '../src/core/input';
import { callKeys } from '../src/drills/info';
import { createProfile, defaultAppearance } from '../src/progress/profile';
import { createContext } from '../src/ui/context';
import { CreateScreen } from '../src/ui/create';
import { FitnessScreen } from '../src/ui/fitness';
import { HubScreen } from '../src/ui/hub';
import type { Screen } from '../src/ui/screens';
import { fakeCtx } from './fakecanvas';
import { FakeKeys, Marker, MemoryStore, key, step } from './uikeys';

test('w a s d steuern wie die pfeiltasten', () => {
  const k = new FakeKeys();
  k.hold('KeyD');
  let i = k.input.sample();
  expect(i.held.right && i.pressed.right).toBe(true);
  k.release('KeyD');
  k.hold('KeyA');
  k.hold('KeyS');
  i = k.input.sample();
  expect(i.held.left && i.held.down && !i.held.right).toBe(true);
  k.release('KeyA');
  k.release('KeyS');
  k.press('KeyW');
  i = k.input.sample();
  expect(i.pressed.up).toBe(true);
});

test('pfeil und buchstabe gleichzeitig: loslassen des einen hält die richtung', () => {
  const k = new FakeKeys();
  k.hold('KeyD');
  k.hold('ArrowRight');
  k.input.sample();
  k.release('KeyD');
  expect(k.input.sample().held.right).toBe(true);
  k.release('ArrowRight');
  expect(k.input.sample().held.right).toBe(false);
});

test('in menüs zählt w/s wie ↑/↓ und a/d wie ←/→', () => {
  const k = new FakeKeys();
  k.press('KeyS');
  k.press('KeyA');
  const keys = k.input.consumeKeys();
  expect(keys.has('ArrowDown')).toBe(true);
  expect(keys.has('ArrowLeft')).toBe(true);
});

function setup() {
  const p = createProfile('Kim', 'boxing', defaultAppearance('boxing'), 'k1');
  const store = new MemoryStore([p, null, null]);
  const ctx = createContext(store, [p, null, null]);
  ctx.active = 0;
  return { p, ctx, k: new FakeKeys(), back: () => new Marker('hub') };
}

test('namen mit w, a, s, d lassen sich weiter tippen', () => {
  const { ctx, k } = setup();
  let s: Screen = new CreateScreen(ctx, 1, () => new Marker('slots'), () => new Marker('morning'));
  s = step(s, k);
  k.type('Wasd');
  s = step(s, k);
  expect((s as CreateScreen).draft.name).toBe('Wasd');
  expect((s as CreateScreen).step).toBe('name');
});

test('in der stadt läuft man mit d nach rechts', () => {
  const { ctx, k, back } = setup();
  const h = new HubScreen(ctx, back);
  step(h, k);
  const x0 = h.pos.x;
  k.hold('KeyD');
  step(h, k, 30);
  k.release('KeyD');
  expect(h.pos.x).toBeGreaterThan(x0 + 20);
});

test('laufband: a und d im takt, die taktspur zeigt a und d', () => {
  const { ctx, k, back } = setup();
  let s: Screen = new FitnessScreen(ctx, back);
  s = key(s, k, 'ArrowDown');
  s = key(s, k, 'Enter');
  const f = s as FitnessScreen;
  for (let i = 0; i < 2000 && !f.session!.done; i++) {
    const se = f.session!;
    if (se.nextBeat() === se.tick + 1) k.press(se.expected() === 'left' ? 'KeyA' : 'KeyD');
    s = step(s, k);
    if (i === 120) {
      const c = fakeCtx();
      s.draw(c.ctx);
      expect(c.texts).toContain('A');
      expect(c.texts).toContain('D');
    }
  }
  expect(f.mode).toBe('result');
  expect(f.session!.result().stars).toBe(5);
});

test('übungs-ansagen zeigen s und d statt pfeilen', () => {
  expect(callKeys({ key: 'heavy', down: true } as Parameters<typeof callKeys>[0])).toBe('S + K');
  expect(callKeys({ key: 'grab', toward: true } as Parameters<typeof callKeys>[0])).toBe('D + I');
});

test('isNavKey: pfeile und w a s d sind lenktasten, andere nicht', () => {
  for (const c of ['ArrowUp', 'ArrowLeft', 'KeyW', 'KeyA', 'KeyS', 'KeyD']) expect(isNavKey(c), c).toBe(true);
  for (const c of ['KeyJ', 'KeyI', 'Space', 'Enter', 'KeyM']) expect(isNavKey(c), c).toBe(false);
});

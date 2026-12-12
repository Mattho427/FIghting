import { expect, test } from 'vitest';
import { random } from '../src/core/rng';
import { BUILDINGS, DISTRICTS, HUB_ENTRIES, WORLD_H, WORLD_W, buildingOf, type Rect } from '../src/town/map';
import {
  DOOR_REACH, MAX_SPEED, WALKER_R, blocked, districtAt, doorAt, facingOf, reachable, spawnFor, stepWalker,
  type Dirs, type Walker,
} from '../src/town/walk';

const inside = (r: Rect, x: number, y: number) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
const walker = (x: number, y: number): Walker => ({ x, y, vx: 0, vy: 0, dir: 'down', phase: 0 });
const dirs = (dx: number, dy: number): Dirs => ({ left: dx < 0, right: dx > 0, up: dy < 0, down: dy > 0 });
const speed = (w: Walker) => Math.hypot(w.vx, w.vy);
/** Freie Fläche im Park des Wohnviertels (in den Daten ohne Hindernis). */
const PARK = { x: 1850, y: 1080 };

test('neun türen, jede einmal, tür an der unterkante des gebäudes', () => {
  const doors = BUILDINGS.filter((b) => b.entry);
  expect(doors.map((b) => b.entry).sort()).toEqual([...HUB_ENTRIES].sort());
  for (const b of doors) expect(b.door!.y).toBe(b.rect.y + b.rect.h);
});

test('gegenden decken die ganze welt lückenlos ab', () => {
  for (let x = 5; x < WORLD_W; x += 97) for (let y = 5; y < WORLD_H; y += 89)
    expect(DISTRICTS.filter((d) => inside(d.rect, x, y))).toHaveLength(1);
  expect(districtAt(buildingOf('boxing').door!.x, buildingOf('boxing').door!.y + 20)).toBe('hafen');
  expect(districtAt(buildingOf('underground').door!.x, buildingOf('underground').door!.y + 20)).toBe('industrie');
  expect(districtAt(buildingOf('home').door!.x, buildingOf('home').door!.y + 20)).toBe('wohnviertel');
});

test('jeder startpunkt ist frei und steht im tür-bereich seiner tür', () => {
  for (const e of HUB_ENTRIES) {
    const w = spawnFor(e);
    expect(blocked(w.x, w.y), e).toBe(false);
    expect(doorAt(w.x, w.y), e).toBe(e);
    expect(w.dir).toBe('down');
  }
});

test('acht richtungen: anlaufen, höchsttempo, schräg nicht schneller', () => {
  for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) {
    if (!dx && !dy) continue;
    const w = walker(PARK.x, PARK.y);
    const d = dirs(dx, dy);
    stepWalker(w, d);
    expect(speed(w)).toBeGreaterThan(0);
    expect(speed(w)).toBeLessThan(MAX_SPEED);
    for (let i = 1; i < 40; i++) {
      stepWalker(w, d);
      expect(speed(w)).toBeLessThanOrEqual(MAX_SPEED + 1e-9);
    }
    expect(speed(w)).toBeCloseTo(MAX_SPEED, 5);
    expect(Math.sign(Math.round(w.x - PARK.x))).toBe(dx);
    expect(Math.sign(Math.round(w.y - PARK.y))).toBe(dy);
    const none = dirs(0, 0);
    for (let i = 0; i < 12; i++) stepWalker(w, none);
    expect(speed(w)).toBe(0);
  }
});

test('blickrichtung: die nähere achse, schräg behält die vorige', () => {
  expect(facingOf(3, 0, 'down')).toBe('right');
  expect(facingOf(0, -3, 'left')).toBe('up');
  expect(facingOf(2, 2, 'right')).toBe('right');
  expect(facingOf(2, 2, 'left')).toBe('down');
  expect(facingOf(0, 0, 'left')).toBe('left');
});

test('gleitet an der wand: schräg gegen eine wand läuft er an ihr entlang', () => {
  const b = buildingOf('kickboxing');
  const bottom = b.rect.y + b.rect.h;
  const w = walker(b.rect.x + 20, bottom + WALKER_R + 0.5);
  expect(doorAt(w.x, w.y)).toBeNull();
  const y0 = w.y;
  for (let i = 0; i < 30; i++) {
    stepWalker(w, dirs(1, -1));
    expect(blocked(w.x, w.y)).toBe(false);
  }
  expect(Math.abs(w.y - y0)).toBeLessThanOrEqual(0.5);
  expect(w.x - (b.rect.x + 20)).toBeGreaterThan(60);
});

test('rutscht um eine ecke: gerade gegen eine kante, die nur ≤ 8 px überlappt', () => {
  const b = buildingOf('kickboxing');
  const bottom = b.rect.y + b.rect.h;
  const w = walker(b.rect.x - WALKER_R + 6, bottom + 40);
  for (let i = 0; i < 40; i++) stepWalker(w, dirs(0, -1));
  expect(w.y).toBeLessThan(bottom - 40);
  expect(blocked(w.x, w.y)).toBe(false);
});

test('nie in ein hindernis, nie aus der welt (zufällige eingaben)', () => {
  const rng = { seed: 4242 };
  for (let run = 0; run < 20; run++) {
    const w = spawnFor(HUB_ENTRIES[Math.floor(random(rng) * HUB_ENTRIES.length)]);
    let d = dirs(0, 0);
    for (let t = 0; t < 2000; t++) {
      if (t % 15 === 0) d = dirs(Math.floor(random(rng) * 3) - 1, Math.floor(random(rng) * 3) - 1);
      stepWalker(w, d);
      if (blocked(w.x, w.y)) throw new Error(`Lauf ${run}, Tick ${t}: im Hindernis bei ${w.x},${w.y}`);
    }
  }
});

test('jede tür ist von der haustür aus erreichbar', () => {
  const home = spawnFor('home');
  for (const e of HUB_ENTRIES) expect(reachable(home, spawnFor(e)), e).toBe(true);
});

test('tür-bereich nur vor der tür, nicht dahinter oder weit weg', () => {
  const d = buildingOf('judo').door!;
  expect(doorAt(d.x, d.y + 30)).toBe('judo');
  expect(doorAt(d.x, d.y + DOOR_REACH + 40)).toBeNull();
  expect(doorAt(d.x + DOOR_REACH + 40, d.y + 30)).toBeNull();
});

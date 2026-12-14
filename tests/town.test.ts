import { expect, test } from 'vitest';
import { createCareer } from '../src/career/state';
import { ROSTER } from '../src/career/roster';
import { random } from '../src/core/rng';
import { BUBBLE_RANGE, catAt, crowdAt, hangouts, nearHangout, pedestrianAt, streetLine, type Hangout } from '../src/town/people';
import { BUILDINGS, CAT_SPOTS, DISTRICTS, HUB_ENTRIES, PATHS, SOLIDS, SPOTS, STREETS, WORLD_H, WORLD_W, buildingOf, type Rect } from '../src/town/map';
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

test('zehn türen, jede einmal, tür an der unterkante des gebäudes', () => {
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

test('eisenwerk steht neben dem sportpark (industriegebiet) und seine tür ist erreichbar', () => {
  const b = buildingOf('fitness');
  expect(b.rect).toEqual({ x: 2420, y: 1730, w: 420, h: 250 });
  expect(b.sign?.text).toBe('EISENWERK');
  expect(districtAt(b.door!.x, b.door!.y + 20)).toBe('industrie');
  expect(reachable(spawnFor('home'), spawnFor('fitness'))).toBe(true);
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

test('gegner unterwegs: gleicher tag → gleiche gegner am gleichen ort, anderer tag kann anders sein', () => {
  const c = createCareer(77);
  expect(hangouts(structuredClone(c))).toEqual(hangouts(c));
  const days = Array.from({ length: 30 }, (_, d) => JSON.stringify(hangouts({ ...c, day: d })));
  expect(new Set(days).size).toBeGreaterThan(10);
  for (let d = 0; d < 30; d++) {
    const n = hangouts({ ...c, day: d }).length;
    expect(n === 1 || n === 2).toBe(true);
  }
});

test('kralle ist unterwegs häufiger zu sehen als ein durchschnittlicher gegner', () => {
  let total = 0, kralle = 0;
  for (const seed of [1, 2, 3, 4, 5]) for (let d = 0; d < 400; d++) {
    for (const h of hangouts({ ...createCareer(seed), day: d })) {
      total++;
      if (h.id === 'kowalski') kralle++;
    }
  }
  expect(kralle).toBeGreaterThan(1.8 * (total / ROSTER.length));
});

test('zwei gegner nie am selben treffpunkt, kein treffpunkt in einem tür-bereich', () => {
  for (const s of Object.values(SPOTS)) expect(doorAt(s.x, s.y)).toBeNull();
  for (let d = 0; d < 200; d++) {
    const hs = hangouts({ ...createCareer(5), day: d });
    expect(new Set(hs.map((h) => h.spot)).size).toBe(hs.length);
    expect(new Set(hs.map((h) => h.id)).size).toBe(hs.length);
    for (const h of hs) expect(h).toMatchObject(SPOTS[h.spot]);
  }
});

test('sprechblase nur in der nähe', () => {
  const hs: Hangout[] = [{ id: 'kowalski', spot: 'kiosk', x: 1000, y: 1000 }];
  expect(nearHangout(hs, 1000 + BUBBLE_RANGE - 5, 1000)?.id).toBe('kowalski');
  expect(nearHangout(hs, 1000 + BUBBLE_RANGE + 5, 1000)).toBeNull();
});

test('spruch unterwegs: gebuchter gegner sagt einen vor-kampf-spruch, sonst einen unterwegs-spruch', () => {
  const c = createCareer(9);
  const o = ROSTER.find((r) => r.id === 'vukov')!;
  expect(o.lines.street).toContain(streetLine(c, 'vukov'));
  c.booked = { opponent: 'vukov', mainEvent: false, underdog: true, rival: false, rematch: false, limit: 77.5 };
  expect(o.lines.pre).toContain(streetLine(c, 'vukov'));
});

test('passanten laufen ihre runde ohne sprung, samstag mehr leute am underground', () => {
  for (let i = 0; i < PATHS.length; i++) {
    for (let t = 0; t < 3000; t++) {
      const a = pedestrianAt(i, t), b = pedestrianAt(i, t + 1);
      expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeLessThanOrEqual(1.5);
      if (blocked(a.x, a.y)) throw new Error(`Pfad ${i}, Tick ${t}: im Hindernis bei ${a.x},${a.y}`);
    }
  }
  expect(crowdAt(true).length).toBeGreaterThan(crowdAt(false).length);
  for (const p of crowdAt(true)) expect(doorAt(p.x, p.y)).toBeNull();
  const u = spawnFor('underground');
  expect(Math.hypot(SPOTS.underground.x - u.x, SPOTS.underground.y - u.y)).toBeLessThanOrEqual(150);
});

test('die katze sitzt an einem ihrer plätze, gleicher tag gleicher platz', () => {
  const c = createCareer(3);
  expect(CAT_SPOTS).toContainEqual(catAt(c));
  expect(catAt(structuredClone(c))).toEqual(catAt(c));
});

test('kein dach liegt auf einer straße oder auf dem wasser (gezeichnete fläche der gebäude)', () => {
  const water = SOLIDS[0];
  const hit = (a: Rect, b: Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  for (const b of BUILDINGS) {
    const drawn = { x: b.rect.x, y: b.rect.y - b.height, w: b.rect.w, h: b.rect.h + b.height };
    for (const s of STREETS) expect(hit(drawn, s), `${b.entry ?? b.sign?.text ?? b.rect.x}`).toBe(false);
    expect(hit(drawn, water), `${b.entry ?? b.rect.x}`).toBe(false);
  }
});

import { expect, test } from 'vitest';
import { defaultAppearance } from '../src/progress/profile';
import { VIEW_H, VIEW_W } from '../src/render/arena';
import { drawTownFigure, townLook } from '../src/render/townFigure';
import { clampCam, drawBigMap, drawMiniMap, drawTown, type TownView } from '../src/render/townScene';
import { BUILDINGS, CARS, DISTRICTS, STREETS, WORLD_H, WORLD_W, buildingOf, type Rect } from '../src/town/map';
import { DOOR_REACH, blocked, spawnFor, type Facing } from '../src/town/walk';
import { coverageCtx, fakeCtx } from './fakecanvas';

const view = (cam: { camX: number; camY: number }, extra: Partial<TownView> = {}): TownView =>
  ({ ...cam, t: 30, actors: [], saturday: false, near: null, cat: { x: 1580, y: 1110 }, ...extra });

test('die stadt deckt das ganze bild ab, auch an allen vier ecken der welt', () => {
  for (const [px, py] of [[0, 0], [WORLD_W, 0], [0, WORLD_H], [WORLD_W, WORLD_H], [WORLD_W / 2, WORLD_H / 2]]) {
    const c = coverageCtx();
    drawTown(c.ctx, view(clampCam(px, py)));
    expect(c.uncovered(), `${px},${py}`).toBe(0);
  }
});

test('nur sichtbares wird gezeichnet: ferne schilder fehlen, nahe sind da', () => {
  const f = fakeCtx();
  const s = spawnFor('boxing');
  drawTown(f.ctx, view(clampCam(s.x, s.y)));
  expect(f.texts).toContain(buildingOf('boxing').sign!.text);
  expect(f.texts).not.toContain(buildingOf('underground').sign!.text);
});

test('eine kamera weit außerhalb der welt zeichnet fast nichts (es wird nach sichtbarkeit ausgesiebt)', () => {
  const near = fakeCtx();
  const s = spawnFor('home');
  drawTown(near.ctx, view(clampCam(s.x, s.y)));
  const far = fakeCtx();
  drawTown(far.ctx, view({ camX: -100000, camY: -100000 }));
  expect(near.draws()).toBeGreaterThan(100);
  expect(far.draws()).toBeLessThan(10);
});

test('große karte nennt alle neun türen und alle sechs gegenden', () => {
  const f = fakeCtx();
  drawBigMap(f.ctx, 1000, 1000, 'down');
  for (const b of BUILDINGS.filter((x) => x.entry)) expect(f.texts).toContain(b.sign!.text);
  for (const d of DISTRICTS) expect(f.texts).toContain(d.name);
});

test('kleine karte zeichnet für jede tür einen punkt in ihrer farbe', () => {
  const f = fakeCtx();
  const fills: string[] = [];
  const ctx = new Proxy(f.ctx, {
    set(t, k, v) {
      if (k === 'fillStyle' && typeof v === 'string') fills.push(v);
      return Reflect.set(t, k, v);
    },
  });
  drawMiniMap(ctx, 1000, 1000, 'down');
  for (const b of BUILDINGS.filter((x) => x.entry)) expect(fills, b.entry!).toContain(`rgb(${b.facade.light})`);
});

test('figur von oben: jede blickrichtung zeichnet, laufen bewegt die beine, zubehör ändert das bild', () => {
  const look = townLook(defaultAppearance('boxing'));
  for (const dir of ['down', 'up', 'left', 'right'] as Facing[]) {
    const a = fakeCtx();
    drawTownFigure(a.ctx, look, 100, 100, dir, 0, 0);
    expect(a.draws(), dir).toBeGreaterThan(0);
    const b = fakeCtx();
    drawTownFigure(b.ctx, look, 100, 100, dir, 1.5, 0);
    expect(b.sum(), dir).not.toBe(a.sum());
  }
  const plain = fakeCtx();
  drawTownFigure(plain.ctx, look, 100, 100, 'down', 0, 0);
  const dressed = fakeCtx();
  drawTownFigure(dressed.ctx, townLook(defaultAppearance('boxing'), ['ponytail', 'beard']), 100, 100, 'down', 0, 0);
  expect(dressed.sum()).not.toBe(plain.sum());
});

test('clampCam hält die kamera in der welt', () => {
  expect(clampCam(0, 0)).toEqual({ camX: 0, camY: 0 });
  expect(clampCam(WORLD_W, WORLD_H)).toEqual({ camX: WORLD_W - VIEW_W, camY: WORLD_H - VIEW_H });
  expect(clampCam(2000, 1000)).toEqual({ camX: 2000 - VIEW_W / 2, camY: 1000 - VIEW_H / 2 });
});

test('sprechblase erscheint mit dem spruch über dem sprecher', () => {
  const f = fakeCtx();
  const s = spawnFor('home');
  const look = townLook(defaultAppearance('boxing'));
  drawTown(f.ctx, view(clampCam(s.x, s.y), { actors: [{ x: s.x + 80, y: s.y, look, dir: 'left', phase: 0, bubble: 'Na, auch noch wach?', who: '„Kralle“' }] }));
  expect(f.texts.join(' ')).toContain('Na, auch noch wach?');
  expect(f.texts).toContain('„Kralle“');
});

test('wer hinter einem gebäude steht, wird blass darüber gezeichnet (geist), sonst nicht', () => {
  const look = townLook(defaultAppearance('boxing'));
  const b = buildingOf('boxing');
  const behind = { x: b.rect.x + b.rect.w / 2, y: b.rect.y - 30 };
  const cam = clampCam(behind.x, behind.y);
  const draws = (ghost: boolean, at: { x: number; y: number }) => {
    const f = fakeCtx();
    drawTown(f.ctx, view(cam, { actors: [{ ...at, look, dir: 'down', phase: 0, ghost }] }));
    return f.draws();
  };
  expect(draws(true, behind)).toBeGreaterThan(draws(false, behind));
  const front = { x: b.door!.x + 150, y: b.door!.y + 40 };
  expect(draws(true, front)).toBe(draws(false, front));
});

test('stadt zeichnet autos an festen plätzen, nie auf einer tür-zone', () => {
  const hit = (a: Rect, b: Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  expect(CARS.length).toBeGreaterThanOrEqual(10);
  for (const c of CARS) {
    const inside = STREETS.some((s) => c.rect.x >= s.x && c.rect.y >= s.y && c.rect.x + c.rect.w <= s.x + s.w && c.rect.y + c.rect.h <= s.y + s.h);
    expect(inside, `auto bei ${c.rect.x},${c.rect.y} auf der straße`).toBe(true);
    for (const b of BUILDINGS) {
      if (!b.door) continue;
      const zone = { x: b.door.x - DOOR_REACH, y: b.door.y, w: DOOR_REACH * 2, h: DOOR_REACH };
      expect(hit(c.rect, zone), `auto bei ${c.rect.x},${c.rect.y} vor ${b.entry}`).toBe(false);
    }
    expect(blocked(c.rect.x + c.rect.w / 2, c.rect.y + c.rect.h / 2)).toBe(true);
  }
  // gezeichnet, wenn sichtbar
  const car = CARS[0];
  const f = fakeCtx();
  const fills: string[] = [];
  const ctx = new Proxy(f.ctx, {
    set(t, k, v) {
      if (k === 'fillStyle' && typeof v === 'string') fills.push(v);
      return Reflect.set(t, k, v);
    },
  });
  drawTown(ctx, view(clampCam(car.rect.x, car.rect.y)));
  expect(fills).toContain(car.color);
});

test('stadtfigur mit schatten, haaren, schuhen', () => {
  // vor Etappe 8: 13 Zeichenaufrufe (12 von hinten)
  const look = townLook(defaultAppearance('boxing'));
  for (const d of ['down', 'up', 'left', 'right'] as const) {
    const f = fakeCtx();
    drawTownFigure(f.ctx, look, 100, 100, d, 0.5, 10);
    expect(f.draws(), d).toBeGreaterThan(20);
  }
});

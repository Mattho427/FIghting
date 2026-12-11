import { expect, test } from 'vitest';
import { createProfile, defaultAppearance } from '../src/progress/profile';
import { ACCESSORIES, FIGHTER_ACCESSORIES, drawAccessories } from '../src/render/accessories';
import { drawFigure } from '../src/render/figure';
import { STANCES } from '../src/render/poses';
import { solvePose } from '../src/render/skeleton';
import { TRAINER_LOOKS } from '../src/render/trainers';
import { STYLES, STYLE_ORDER } from '../src/sim/styles';
import { fakeCtx } from './fakecanvas';

const boxer = STYLES.boxing;
const base = { outfit: boxer.outfit, colors: { topColor: '#333', bottomColor: '#444', accent: '#c00' } };

test('zubehör: jedes accessory wird ohne fehler gezeichnet', () => {
  expect(ACCESSORIES.length).toBe(14);
  const f = fakeCtx();
  for (const mirror of [1, -1] as const) {
    const j = solvePose(STANCES.boxing, 400, 600, mirror);
    for (const a of ACCESSORIES) {
      f.reset();
      const look = { ...base, accessories: [a] };
      for (const layer of ['back', 'body', 'front'] as const) drawAccessories(f.ctx, j, look, layer);
      expect(f.draws(), `${a} (mirror ${mirror})`).toBeGreaterThan(0);
      drawFigure(f.ctx, j, look);
    }
  }
});

test('zubehör: ohne accessories zeichnet drawAccessories nichts', () => {
  const f = fakeCtx();
  const j = solvePose(STANCES.boxing, 400, 600, 1);
  for (const layer of ['back', 'body', 'front'] as const) drawAccessories(f.ctx, j, base, layer);
  expect(f.draws()).toBe(0);
});

test('kämpfer-outfits enthalten keine pratzen', () => {
  for (const id of STYLE_ORDER) {
    const s = STYLES[id];
    expect(JSON.stringify(s.outfit)).not.toMatch(/pads|accessor/i);
    expect(JSON.stringify(defaultAppearance(id))).not.toMatch(/pads|accessor/i);
    const p = createProfile('Test', id, defaultAppearance(id), 'x');
    expect(JSON.stringify(p.appearance)).not.toMatch(/pads|accessor/i);
  }
});

test('sieben trainer, jeder mit eigenem look; pratzen nur bei trainern, die halten', () => {
  expect(Object.keys(TRAINER_LOOKS).sort()).toEqual([...STYLE_ORDER].sort());
  const keys = STYLE_ORDER.map((id) => JSON.stringify([...(TRAINER_LOOKS[id].accessories ?? [])].sort()));
  expect(new Set(keys).size).toBe(7);
  expect(TRAINER_LOOKS.boxing.accessories).toContain('pads');
  expect(TRAINER_LOOKS.kickboxing.accessories).toContain('pads');
  expect(TRAINER_LOOKS.muaythai.accessories).toContain('thaiPads');
  for (const id of ['wrestling', 'judo', 'bjj', 'karate'] as const) {
    expect(TRAINER_LOOKS[id].accessories ?? []).not.toContain('pads');
    expect(TRAINER_LOOKS[id].accessories ?? []).not.toContain('thaiPads');
  }
});

test('kämpfer-zubehör: tattoos und narbe werden gezeichnet, keine pratzen', () => {
  expect(FIGHTER_ACCESSORIES).not.toContain('pads');
  expect(FIGHTER_ACCESSORIES).not.toContain('thaiPads');
  for (const a of ['tattooArm', 'tattooChest', 'scar'] as const) expect(FIGHTER_ACCESSORIES).toContain(a);
  const f = fakeCtx();
  for (const mirror of [1, -1] as const) {
    const j = solvePose(STANCES.boxing, 400, 600, mirror);
    for (const a of FIGHTER_ACCESSORIES) {
      f.reset();
      for (const layer of ['back', 'body', 'front'] as const) drawAccessories(f.ctx, j, { ...base, accessories: [a] }, layer);
      expect(f.draws(), `${a} (mirror ${mirror})`).toBeGreaterThan(0);
    }
  }
});

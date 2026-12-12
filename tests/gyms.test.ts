import { expect, test } from 'vitest';
import { createDrill } from '../src/drills/core';
import { GYMS, GYM_ORDER } from '../src/gyms/data';
import { buildStyle, createProfile, defaultAppearance } from '../src/progress/profile';
import { visitGym } from '../src/progress/training';
import { drawGymScene } from '../src/render/gyms';
import { TRAINER_LOOKS } from '../src/render/trainers';
import { STYLES, STYLE_ORDER } from '../src/sim/styles';
import { perfectBot, runDrill } from './drillbot';
import { fakeCtx } from './fakecanvas';

const SPEC: Record<string, [string, string, [string, string]]> = {
  boxing: ['Kalles Boxkeller', 'Onkel Kalle', ['pads', 'evade']],
  kickboxing: ['Fight Factory', 'Mira', ['kickPads', 'counter']],
  muaythai: ['Tiger-Camp', 'Kru Somchai', ['thaiPads', 'clinchKnees']],
  wrestling: ['Ringerhalle Nord', 'Coach Brandt', ['shootTiming', 'sprawl']],
  judo: ['Dojo Mori', 'Sensei Mori', ['throws', 'osaekomi']],
  bjj: ['No-Gi Lab', 'Rafa', ['positions', 'subChain']],
  karate: ['Dojo Kiai', 'Sensei Ito', ['inout', 'counterKick']],
};

test('sieben gyms mit namen und trainern laut spec', () => {
  expect(GYM_ORDER).toEqual(STYLE_ORDER);
  for (const id of GYM_ORDER) {
    const g = GYMS[id];
    const [name, trainer, drills] = SPEC[id];
    expect(g.id).toBe(id);
    expect(g.name).toBe(name);
    expect(g.trainer.name).toBe(trainer);
    expect(g.drills).toEqual(drills);
    expect(g.trainer.look).toBe(TRAINER_LOOKS[id]);
    expect(g.sign.text.length).toBeGreaterThan(0);
  }
});

test('jeder trainer hat je mindestens drei sätze für begrüßung, lob, kritik, aufstieg', () => {
  for (const id of GYM_ORDER) {
    const l = GYMS[id].trainer.lines;
    for (const k of ['greet', 'praise', 'scold', 'rankUp'] as const) {
      expect(l[k].length, `${id}.${k}`).toBeGreaterThanOrEqual(3);
      expect(new Set(l[k]).size).toBe(l[k].length);
    }
    expect(l.locked.length).toBeGreaterThanOrEqual(1);
    expect(l.quick.length).toBeGreaterThanOrEqual(1);
    for (const s of Object.values(l).flat()) expect(s.trim().length).toBeGreaterThan(0);
  }
});

test('die übungen jedes gyms laufen mit den rang-1-techniken dieses gyms', () => {
  for (const gym of GYM_ORDER) {
    for (const base of STYLE_ORDER) {
      const p = createProfile('Test', base, defaultAppearance(base), `t-${base}`);
      visitGym(p, gym);
      const style = buildStyle(p);
      for (const drill of GYMS[gym].drills) {
        const d = createDrill(drill, style, STYLES[gym], 5, GYMS[gym].trainer.lines);
        const r = runDrill(d, perfectBot(), 20000);
        expect(r.stars, `${base} im Gym ${gym}, Übung ${drill}: ${JSON.stringify(r)}`).toBeGreaterThanOrEqual(4);
      }
    }
  }
});

test('jede kulisse zeichnet ohne fehler und bewegt sich', () => {
  const f = fakeCtx();
  for (const id of GYM_ORDER) {
    const sums: number[] = [];
    for (const t of [0, 45, 1000]) {
      f.reset();
      drawGymScene(f.ctx, id, t);
      expect(f.draws(), `${id} t=${t}`).toBeGreaterThan(60);
      sums.push(f.sum());
    }
    expect(new Set(sums).size, `${id} bewegt sich nicht`).toBe(3);
  }
});

/** Zeichenfläche, die nur Rechtecke in Bildschirm-Koordinaten mitschreibt (translate/save/restore werden verfolgt). */


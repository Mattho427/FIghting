import { STYLES, STYLE_ORDER } from '../src/sim/styles';
import { createMatchFromDefs } from '../src/sim/match';
import { techniqueById, techniquesOf } from '../src/progress/techniques';
import { buildStyle, createProfile, defaultAppearance } from '../src/progress/profile';
import type { Appearance } from '../src/progress/types';
import { intent, run } from './helpers';

const look: Appearance = {
  skin: '#c68e63', hair: '#1a120c', top: 'rashguard', bottom: 'shorts',
  topColor: '#123456', bottomColor: '#222222', accent: '#ffcc00',
};

describe('kämpfer-profil', () => {
  test('neuer boxer startet mit 45 % der werte, mindestens 15', () => {
    const p = createProfile('Max', 'boxing', { ...look }, 'p1');
    expect(p.stats.power).toBe(38);
    expect(p.stats.submissions).toBe(15);
    expect(p.ranks.boxing).toEqual({ rank: 1, xp: 0 });
    expect(p.known).toContain('boxing.j');
    expect(p.known).not.toContain('boxing.l');
    expect(p.subs).toEqual([]);
  });

  test('katalog: jeder stil hat rang-1-techniken für alle pflichtplätze', () => {
    for (const id of STYLE_ORDER) {
      const slots = techniquesOf(id, 1).map((t) => t.slot);
      for (const s of ['j', 'k', 'clinchJ', 'clinchK', 'clinchL', 'shoot', 'clinchTakedown']) expect(slots, `${id} ${s}`).toContain(s);
    }
    expect(techniqueById('wrestling.shoot')?.name).toBe('Double Leg');
    expect(techniqueById('bjj.sub.triangle')?.rank).toBe(3);
  });

  test('buildStyle liefert einen kampffähigen stil', () => {
    const p = createProfile('Ana', 'bjj', { ...look }, 'p2');
    const s = buildStyle(p);
    expect(s.stats.groundOffense).toBe(40);
    expect(s.grappling.canPullGuard).toBe(true);
    expect(s.submissions).toEqual(['kimura']);
    const m = createMatchFromDefs(s, STYLES.boxing, 1);
    run(m, 600, intent({ right: true }));
    expect(m.tick).toBe(600);
  });

  test('buildStyle repariert ungültige belegung', () => {
    const p = createProfile('Max', 'boxing', { ...look }, 'p1');
    p.loadout.j = 'bjj.sub.armbar';
    p.loadout.k = 'gibtsnicht';
    p.loadout.l = 'karate.l';
    const s = buildStyle(p);
    expect(s.moves.j.name).toBe('Jab');
    expect(s.moves.k.name).toBe('Cross');
    expect(s.moves.l).toBeNull();
  });

  test('gelernte technik eines anderen stils landet im kampf', () => {
    const p = createProfile('Max', 'boxing', { ...look }, 'p1');
    p.known.push('wrestling.shoot', 'bjj.sub.armbar');
    p.loadout.shoot = 'wrestling.shoot';
    p.subs = ['armbar', 'triangle'];
    const s = buildStyle(p);
    expect(s.grappling.shoot.name).toBe('Double Leg');
    expect(s.submissions).toEqual(['armbar']);
  });

  test('aussehen bestimmt das outfit', () => {
    const s = buildStyle(createProfile('Max', 'karate', { ...look, belt: true }, 'p1'));
    expect(s.outfit).toMatchObject({ top: 'rashguard', topColor: '#123456', bottom: 'shorts', skin: '#c68e63', belt: true });
    expect(s.name).toBe('Max');
    expect(s.stance).toBe('karate');
  });
});

test('createProfile hat version 2 und eine karriere', () => {
  const p = createProfile('Neu', 'judo', defaultAppearance('judo'), 'z9');
  expect(p.version).toBe(2);
  expect(p.career.ladder).toHaveLength(13);
  expect(p.career.energy).toBe(100);
});

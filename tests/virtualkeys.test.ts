import { describe, expect, test } from 'vitest';
import { KeyboardInput } from '../src/core/input';
import { PadMapper, readPad, textKeys, type PadState } from '../src/core/pad';
import { VirtualKeys } from '../src/core/virtualkeys';

function rig() {
  const target = new EventTarget();
  const input = new KeyboardInput(target);
  const log: string[] = [];
  target.addEventListener('keydown', (e) => log.push(`+${(e as KeyboardEvent).code}`));
  target.addEventListener('keyup', (e) => log.push(`-${(e as KeyboardEvent).code}`));
  return { target, input, log, vk: new VirtualKeys(target) };
}

const pad = (pressed: number[] = [], axes: number[] = [0, 0, 0, 0]): PadState => {
  const buttons = Array.from({ length: 17 }, (_, i) => pressed.includes(i));
  return { buttons, axes };
};

describe('virtuelle tasten', () => {
  test('nur änderungen werden geschickt, die tastatur sieht sie', () => {
    const { input, log, vk } = rig();
    vk.sync('touch', ['ArrowLeft']);
    vk.sync('touch', ['ArrowLeft']);
    expect(log).toEqual(['+ArrowLeft']);
    expect(input.sample().held.left).toBe(true);
    vk.sync('touch', ['KeyJ']);
    expect(log).toEqual(['+ArrowLeft', '+KeyJ', '-ArrowLeft']);
    const i = input.sample();
    expect(i.held.left).toBe(false);
    expect(i.pressed.light).toBe(true);
    expect([...input.consumeKeys()]).toContain('KeyJ');
  });

  test('zwei quellen, dieselbe taste: erst wenn beide loslassen', () => {
    const { log, vk } = rig();
    vk.sync('touch', ['Space']);
    vk.sync('pad', ['Space']);
    vk.sync('touch', []);
    expect(log).toEqual(['+Space']);
    vk.sync('pad', []);
    expect(log).toEqual(['+Space', '-Space']);
  });

  test('virtuelle tasten tippen nichts ins namensfeld', () => {
    const { input, vk } = rig();
    vk.sync('touch', ['Space', 'KeyJ', 'Enter']);
    expect(input.consumeText()).toBe('');
  });

  test('alles loslassen', () => {
    const { log, vk } = rig();
    vk.sync('touch', ['ArrowUp', 'KeyK']);
    vk.releaseAll();
    expect(log.filter((l) => l.startsWith('-')).sort()).toEqual(['-ArrowUp', '-KeyK']);
  });
});

describe('gamepad', () => {
  test('aktion: knöpfe wie die tastatur im kampf', () => {
    const p = new PadMapper();
    expect([...p.codes(pad([2]), 'action')]).toEqual(['KeyJ']);
    expect([...p.codes(pad([3]), 'action')]).toEqual(['KeyK']);
    expect([...p.codes(pad([1]), 'action')]).toEqual(['KeyL']);
    expect([...p.codes(pad([0]), 'action')]).toEqual(['KeyI']);
    for (const b of [4, 5, 6, 7]) expect([...new PadMapper().codes(pad([b]), 'action')]).toEqual(['Space']);
    expect([...new PadMapper().codes(pad([9]), 'action')]).toEqual(['Escape']);
    expect([...new PadMapper().codes(pad([14, 12]), 'action')].sort()).toEqual(['ArrowLeft', 'ArrowUp']);
  });

  test('menü: ok, zurück, plan', () => {
    expect([...new PadMapper().codes(pad([0]), 'menu')]).toEqual(['Enter']);
    expect([...new PadMapper().codes(pad([1]), 'menu')]).toEqual(['Escape']);
    expect([...new PadMapper().codes(pad([3]), 'menu')]).toEqual(['Tab']);
    expect([...new PadMapper().codes(pad([9]), 'menu')]).toEqual(['Escape']);
    expect([...new PadMapper().codes(pad([13, 15]), 'menu')].sort()).toEqual(['ArrowDown', 'ArrowRight']);
  });

  test('linker stick ab 0,5 ist eine richtung', () => {
    const p = new PadMapper();
    expect([...p.codes(pad([], [0.3, -0.4, 0, 0]), 'action')]).toEqual([]);
    expect([...p.codes(pad([], [0.8, -0.7, 0, 0]), 'action')].sort()).toEqual(['ArrowRight', 'ArrowUp']);
    expect([...p.codes(pad([], [-0.9, 0.6, 0, 0]), 'action')].sort()).toEqual(['ArrowDown', 'ArrowLeft']);
  });

  test('belegungswechsel: gehaltener knopf zählt erst nach dem loslassen', () => {
    const p = new PadMapper();
    expect([...p.codes(pad([0]), 'action')]).toEqual(['KeyI']);
    expect([...p.codes(pad([0]), 'menu')]).toEqual([]);
    expect([...p.codes(pad([]), 'menu')]).toEqual([]);
    expect([...p.codes(pad([0]), 'menu')]).toEqual(['Enter']);
  });

  test('kein pad: keine tasten', () => {
    expect([...new PadMapper().codes(null, 'menu')]).toEqual([]);
  });
});

describe('bildschirmtastatur', () => {
  const B = { code: 'Backspace', key: 'Backspace' };
  const ch = (key: string) => ({ code: 'Unidentified', key });
  test('getippte zeichen', () => {
    expect(textKeys(' ', ' Ki')).toEqual([ch('K'), ch('i')]);
  });
  test('löschen, auch über den anfang hinaus', () => {
    expect(textKeys(' Ki', ' K')).toEqual([B]);
    expect(textKeys(' ', '')).toEqual([B]);
  });
  test('wort-vorschlag ersetzt: erst löschen, dann neu', () => {
    expect(textKeys(' Kin', ' Kim ')).toEqual([B, ch('m'), ch(' ')]);
  });
  test('nichts geändert', () => {
    expect(textKeys(' Ki', ' Ki')).toEqual([]);
  });
});

describe('pad lesen', () => {
  const gp = (pressed: number[], axes = [0, 0]) => ({
    connected: true, axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i) })),
  });
  test('erstes verbundenes pad', () => {
    expect(readPad(() => [null, gp([0], [0.7, 0])])).toEqual({ buttons: gp([0]).buttons.map((b) => b.pressed), axes: [0.7, 0] });
  });
  test('ohne pad oder ohne api: null', () => {
    expect(readPad(() => [null, null])).toBeNull();
    expect(readPad(undefined)).toBeNull();
  });
  test('verbotene gamepad-api (eingebettet) wirft nicht', () => {
    expect(readPad(() => { throw new Error('SecurityError'); })).toBeNull();
  });
});

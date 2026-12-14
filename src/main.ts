import { WebAudioSink } from './audio/engine';
import { sceneFor } from './audio/music';
import { loadVolume, nextVolume, saveVolume, volumeLabel, type KeyValue } from './audio/settings';
import { setSound, sound } from './audio/sound';
import { KeyboardInput, WASD, isNavKey } from './core/input';
import { FixedLoop } from './core/loop';
import { PadMapper, textKeys, type PadState } from './core/pad';
import { VirtualKeys } from './core/virtualkeys';
import { VIEW_H, VIEW_W } from './render/arena';
import { runGallery } from './render/gallery';
import { runGymPreview, runScenePreview } from './render/gyms/preview';
import { STYLES } from './sim/styles';
import type { StyleId } from './sim/types';
import { text } from './render/hud';
import { LocalStore, openStore } from './save/store';
import { createContext, loadInto, type Enter } from './ui/context';
import { HubScreen } from './ui/hub';
import { MorningScreen } from './ui/morning';
import { FightScreen, type Screen } from './ui/screens';
import { TitleScreen } from './ui/title';
import { TouchControls, type TouchExtras } from './ui/touch';

const canvas = document.getElementById('game') as HTMLCanvasElement;

function fit(): void {
  const s = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * s)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * s)}px`;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(VIEW_W * s * dpr);
  canvas.height = Math.floor(VIEW_H * s * dpr);
}

function start(): void {
  fit();
  window.addEventListener('resize', fit);
  const ctx = canvas.getContext('2d')!;
  const input = new KeyboardInput(window);
  const storage: KeyValue | null = (() => {
    try {
      return window.localStorage;
    } catch {
      return null;
    }
  })();
  // Spielstand im Hintergrund öffnen (Datenbank oder Browser); bis dahin wartet „Mein Kämpfer“.
  const career = createContext(new LocalStore(null), [null, null, null], storage);
  void loadInto(career, openStore());
  const enter: Enter = (c) => new MorningScreen(c, () => new HubScreen(c, () => new TitleScreen(c, enter)));
  let screen: Screen = new TitleScreen(career, enter);
  // Ton: erst nach der ersten Taste oder dem ersten Klick (so wollen es die Browser). M schaltet laut/leise/aus.
  const audio = new WebAudioSink(loadVolume(storage));
  setSound(audio);
  let toast = { text: '', until: 0 };
  const typing = () => (screen as { name: string; step?: string }).name === 'create' && (screen as { step?: string }).step === 'name';
  const inGame = () => screen.name === 'fight' || screen.name === 'drill';
  window.addEventListener('keydown', (e) => {
    audio.unlock();
    if (e.repeat) return;
    if (e.code === 'KeyM' && !typing()) {
      const v = nextVolume(audio.volumeLevel);
      audio.setVolume(v);
      saveVolume(storage, v);
      toast = { text: volumeLabel(v), until: performance.now() + 1500 };
      return;
    }
    if (inGame()) return;
    if (e.code === 'Enter' || e.code === 'Space') sound().cues([{ kind: 'uiOk', power: 1, pan: 0 }]);
    else if (e.code === 'Escape') sound().cues([{ kind: 'uiBack', power: 1, pan: 0 }]);
    else if (isNavKey(e.code) && !(e.code in WASD && typing()) && screen.name !== 'hub' && !screen.quietKeys) sound().cues([{ kind: 'ui', power: 1, pan: 0 }]);
  });
  const sceneNow = () => {
    const s = screen as Screen & { setup?: { mode?: string }; crowdFill?: number };
    audio.scene(sceneFor(s.name, s.setup?.mode), s.crowdFill ?? 0);
    audio.update();
  };
  const game = { get screen() { return screen; }, ctx: career, audio };
  (window as unknown as { __game: typeof game }).__game = game;

  const toView = (clientX: number, clientY: number) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((clientX - r.left) / r.width) * VIEW_W, y: ((clientY - r.top) / r.height) * VIEW_H };
  };
  canvas.addEventListener('mousedown', (e) => {
    audio.unlock();
    const { x, y } = toView(e.clientX, e.clientY);
    const next = screen.click?.(x, y);
    if (next) screen = next;
    canvas.focus();
  });

  // Touch und Gamepad schicken dieselben Tastendrücke wie die Tastatur (an das Fenster).
  const keys = new VirtualKeys(window);
  const touch = new TouchControls();
  let touchMode = false;
  const mode = () => screen.controls ?? 'menu';
  const extras = (): TouchExtras => ({ plan: screen.name === 'hub', keyboard: typing() });
  const sendKey = (code: string, key: string) =>
    window.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { code, key, repeat: false }));
  // Verstecktes Eingabefeld für die Bildschirmtastatur bei der Namenseingabe.
  const field = document.createElement('input');
  field.type = 'text';
  field.autocomplete = 'off';
  field.setAttribute('autocapitalize', 'words');
  field.setAttribute('aria-label', 'Name');
  field.setAttribute('autocorrect', 'off');
  field.spellcheck = false;
  field.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:1px;opacity:0;border:0;padding:0;font-size:16px;';
  document.body.appendChild(field);
  // Ein Leerzeichen als Anker, damit Löschen auch bei leerem Feld ein Ereignis auslöst.
  let fieldWas = ' ';
  const resetField = () => { field.value = fieldWas = ' '; field.setSelectionRange(1, 1); };
  field.addEventListener('keydown', (e) => {
    // Echte Tasten aus dem Feld nicht doppelt zählen: Zeichen kommen über „input“, Enter schicken wir selbst.
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); sendKey('Enter', 'Enter'); resetField(); }
  });
  field.addEventListener('keyup', (e) => e.stopPropagation());
  field.addEventListener('input', () => {
    for (const k of textKeys(fieldWas, field.value)) sendKey(k.code, k.key);
    fieldWas = field.value;
    if (!field.value.startsWith(' ')) resetField();
  });
  const touchList = (e: TouchEvent, fn: (id: number, x: number, y: number) => void) => {
    for (const t of Array.from(e.changedTouches)) {
      const { x, y } = toView(t.clientX, t.clientY);
      fn(t.identifier, x, y);
    }
  };
  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    audio.unlock();
    touchMode = true;
    touchList(e, (id, x, y) => {
      const hit = touch.down(id, x, y, mode(), extras());
      if (hit?.id === 'keyboard') { resetField(); field.focus(); }
      else if (!hit) {
        const next = screen.click?.(x, y);
        if (next) screen = next;
      }
    });
    keys.sync('touch', touch.codes());
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    touchList(e, (id, x, y) => touch.move(id, x, y));
    keys.sync('touch', touch.codes());
  }, { passive: false });
  const lift = (e: TouchEvent) => {
    e.preventDefault();
    audio.unlock();
    touchList(e, (id) => touch.up(id));
    keys.sync('touch', touch.codes());
  };
  canvas.addEventListener('touchend', lift, { passive: false });
  canvas.addEventListener('touchcancel', lift, { passive: false });

  const pads = new PadMapper();
  let hadPad = false;
  const readPad = (): PadState | null => {
    const list = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
    for (const p of list) if (p && p.connected !== false) return { buttons: p.buttons.map((b) => b.pressed), axes: [...p.axes] };
    return null;
  };
  const pollPad = () => {
    const pad = readPad();
    if (pad && !hadPad) toast = { text: 'Controller verbunden', until: performance.now() + 2000 };
    if (!pad && hadPad) toast = { text: 'Controller getrennt', until: performance.now() + 2000 };
    hadPad = !!pad;
    keys.sync('pad', pads.codes(pad, mode()));
  };
  window.addEventListener('blur', () => { touch.clear(); keys.releaseAll(); });

  // Ohne Fokus (z. B. eingebettet, bevor jemand hineinklickt) kommen keine Tasten an: Spiel anhalten und Hinweis zeigen.
  const focused = () => document.hasFocus();
  const loop = new FixedLoop(
    () => {
      if (!focused()) return;
      pollPad();
      const next = screen.tick(input);
      if (next) screen = next;
      if (screen instanceof FightScreen) screen.captureFigures();
      if (!typing() && document.activeElement === field) field.blur();
    },
    () => {
      ctx.setTransform(canvas.width / VIEW_W, 0, 0, canvas.height / VIEW_H, 0, 0);
      screen.draw(ctx);
      sceneNow();
      if (touchMode) touch.draw(ctx, mode(), extras());
      if (performance.now() < toast.until) {
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(VIEW_W / 2 - 160, 104, 320, 44);
        text(ctx, toast.text, VIEW_W / 2, 134, 22, '#ffffff', 'center');
      }
      if ((touchMode || navigator.maxTouchPoints > 0) && window.innerHeight > window.innerWidth) {
        ctx.fillStyle = 'rgba(0,0,0,0.85)';
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
        text(ctx, 'BITTE QUER HALTEN', VIEW_W / 2, VIEW_H / 2 + 20, 64, '#ffffff', 'center');
      }
      if (!focused()) {
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(0, VIEW_H / 2 - 50, VIEW_W, 100);
        text(ctx, 'KLICKE INS BILD, UM MIT DER TASTATUR ZU SPIELEN', VIEW_W / 2, VIEW_H / 2 + 12, 32, '#ffffff', 'center');
      }
    },
  );
  loop.start();
  canvas.focus();
}

const query = new URLSearchParams(location.search);
const previewGym = query.get('gym');
if (query.has('gallery')) runGallery(canvas);
else if (query.has('scene')) runScenePreview(canvas, query.get('scene') ?? 'arena');
else if (previewGym && previewGym in STYLES) runGymPreview(canvas, previewGym as StyleId, query.has('t') ? Number(query.get('t')) : null);
else start();

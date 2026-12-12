import { WebAudioSink } from './audio/engine';
import { sceneFor } from './audio/music';
import { loadVolume, nextVolume, saveVolume, volumeLabel, type KeyValue } from './audio/settings';
import { setSound, sound } from './audio/sound';
import { KeyboardInput, WASD, isNavKey } from './core/input';
import { FixedLoop } from './core/loop';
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

  canvas.addEventListener('mousedown', (e) => {
    audio.unlock();
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * VIEW_W;
    const y = ((e.clientY - r.top) / r.height) * VIEW_H;
    const next = screen.click?.(x, y);
    if (next) screen = next;
    canvas.focus();
  });

  // Ohne Fokus (z. B. eingebettet, bevor jemand hineinklickt) kommen keine Tasten an: Spiel anhalten und Hinweis zeigen.
  const focused = () => document.hasFocus();
  const loop = new FixedLoop(
    () => {
      if (!focused()) return;
      const next = screen.tick(input);
      if (next) screen = next;
      if (screen instanceof FightScreen) screen.captureFigures();
    },
    () => {
      ctx.setTransform(canvas.width / VIEW_W, 0, 0, canvas.height / VIEW_H, 0, 0);
      screen.draw(ctx);
      sceneNow();
      if (performance.now() < toast.until) {
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(VIEW_W / 2 - 118, 104, 236, 44);
        text(ctx, toast.text, VIEW_W / 2, 134, 22, '#ffffff', 'center');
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

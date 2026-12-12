import { sound } from '../audio/sound';
import { ROSTER } from '../career/roster';
import { FIGHT_DAY, weekdayOf } from '../career/state';
import type { KeyboardInput } from '../core/input';
import { DRILL_INFO } from '../drills/info';
import { GYMS } from '../gyms/data';
import { rankName } from '../progress/training';
import { VIEW_H, VIEW_W } from '../render/arena';
import { text } from '../render/hud';
import { townLook, type TownLook } from '../render/townFigure';
import { clampCam, drawBigMap, drawMiniMap, drawTown, type Actor } from '../render/townScene';
import { STYLES } from '../sim/styles';
import { DISTRICTS, PATHS, buildingOf, type DistrictId, type HubEntry } from '../town/map';
import { catAt, crowdAt, hangouts, nearHangout, pedestrianAt, streetLine } from '../town/people';
import { districtAt, doorAt, facingOf, spawnFor, stepWalker, type Walker } from '../town/walk';
import { dayLabel, drawEnergy, fightTonight } from './careerWidgets';
import { activeProfile, type GameContext } from './context';
import { FightNightScreen } from './fightnight';
import { FitnessScreen } from './fitness';
import { GymScreen } from './gym';
import { HomeScreen } from './home';
import { RankingScreen } from './ranking';
import type { Screen } from './screens';
import { ACCENT, UI_FONT, footer, panel } from './widgets';

const FOOTER = 'Pfeiltasten laufen · Enter hinein · Tab Karte · Esc Titelbild';
const MAP_FOOTER = 'Tab oder Esc schließt die Karte';
/** So lange (Ticks) steht der Name einer Gegend im Bild; die letzten 30 blendet er aus. */
const BANNER_TICKS = 120;
const CAM_EASE = 0.15;

/** Uhr der Stadt: läuft weiter, auch wenn man kurz in einem Gebäude war (Passanten springen nicht zurück). */
let townClock = 0;

const PEOPLE: TownLook[] = [
  { skin: '#e0b48f', hair: '#2b1d12', top: '#37474f', bottom: '#263238', accent: '#90a4ae', accessories: [] },
  { skin: '#8d5a3b', hair: '#111111', top: '#6a1b9a', bottom: '#212121', accent: '#ce93d8', accessories: ['ponytail'] },
  { skin: '#f1c8a5', hair: '#c9a26b', top: '#2e7d32', bottom: '#3e2723', accent: '#a5d6a7', accessories: [] },
  { skin: '#c68e60', hair: '#3a2a1a', top: '#ef6c00', bottom: '#37474f', accent: '#ffcc80', accessories: ['beard'] },
  { skin: '#e8c4a0', hair: '#cfcfcf', top: '#5d4037', bottom: '#455a64', accent: '#bcaaa4', accessories: ['greyHair'] },
  { skin: '#6d4330', hair: '#0e0e0e', top: '#1565c0', bottom: '#1b1b1b', accent: '#90caf9', accessories: [] },
  { skin: '#f3d1b3', hair: '#7a3b1d', top: '#ad1457', bottom: '#2b2b2b', accent: '#f48fb1', accessories: ['ponytail'] },
  { skin: '#b07a4f', hair: '#1b1b1b', top: '#424242', bottom: '#5d4037', accent: '#e53935', accessories: ['headband'] },
];

const nameOf = (d: DistrictId) => DISTRICTS.find((x) => x.id === d)!.name;

/** Die Stadt: frei laufen, Türen betreten, Leute treffen. */
export class HubScreen implements Screen {
  readonly name = 'hub';
  private t = 0;
  private w: Walker;
  private cam: { camX: number; camY: number };
  private where: DistrictId;
  private bannerT = BANNER_TICKS;
  private map = false;

  constructor(private ctx: GameContext, private back: () => Screen, start: HubEntry = 'home') {
    this.w = spawnFor(start);
    this.cam = clampCam(this.w.x, this.w.y);
    this.where = districtAt(this.w.x, this.w.y);
  }

  get pos(): { x: number; y: number } {
    return { x: this.w.x, y: this.w.y };
  }

  get near(): HubEntry | null {
    return doorAt(this.w.x, this.w.y);
  }

  get district(): DistrictId {
    return this.where;
  }

  get mapOpen(): boolean {
    return this.map;
  }

  get banner(): string | null {
    return this.bannerT > 0 ? nameOf(this.where) : null;
  }

  get camera(): { camX: number; camY: number } {
    return { ...this.cam };
  }

  /** Test-Zugang: direkt vor eine Tür stellen. */
  placeAt(e: HubEntry): void {
    this.w = spawnFor(e);
    this.cam = clampCam(this.w.x, this.w.y);
    this.where = districtAt(this.w.x, this.w.y);
  }

  private open(e: HubEntry): Screen {
    const here = () => new HubScreen(this.ctx, this.back, e);
    if (e === 'underground') return fightTonight(activeProfile(this.ctx).career) ? new FightNightScreen(this.ctx, here) : new RankingScreen(this.ctx, here);
    if (e === 'home') return new HomeScreen(this.ctx, here);
    if (e === 'fitness') return new FitnessScreen(this.ctx, here);
    return new GymScreen(this.ctx, e, here);
  }

  tick(input: KeyboardInput): Screen | null {
    const keys = input.consumeKeys();
    input.consumeText();
    const intent = input.sample();
    this.t++;
    townClock++;
    if (this.bannerT > 0) this.bannerT--;
    if (this.map) {
      if (keys.has('Tab') || keys.has('Escape')) this.map = false;
      return null;
    }
    if (keys.has('Tab')) {
      this.map = true;
      this.w.vx = 0;
      this.w.vy = 0;
      return null;
    }
    if (keys.has('Escape')) return this.back();
    const near = this.near;
    if (near && (keys.has('Enter') || keys.has('Space') || keys.has('KeyJ'))) return this.open(near);

    const before = Math.floor(this.w.phase / (Math.PI * 2));
    stepWalker(this.w, intent.held);
    if (Math.floor(this.w.phase / (Math.PI * 2)) !== before) sound().cues([{ kind: 'step', power: 0.25, pan: 0 }]);
    const want = clampCam(this.w.x, this.w.y);
    this.cam.camX += (want.camX - this.cam.camX) * CAM_EASE;
    this.cam.camY += (want.camY - this.cam.camY) * CAM_EASE;
    if (Math.abs(want.camX - this.cam.camX) < 0.05) this.cam.camX = want.camX;
    if (Math.abs(want.camY - this.cam.camY) < 0.05) this.cam.camY = want.camY;
    const d = districtAt(this.w.x, this.w.y);
    if (d !== this.where) {
      this.where = d;
      this.bannerT = BANNER_TICKS;
    }
    return null;
  }

  click(x: number, y: number): Screen | null {
    const near = this.near;
    if (!near || this.map) return null;
    const d = buildingOf(near).door!;
    const dx = d.x - this.cam.camX, dy = d.y - this.cam.camY;
    if (Math.abs(x - dx) > 82 || y < dy - 142 || y > dy + 50) return null;
    return this.open(near);
  }

  private info(e: HubEntry): [string, string, string] {
    if (e === 'underground') return ['UNDERGROUND', 'Rangliste, Angebote des Veranstalters, Kampfabend am Samstag', 'Trainingskampf: freie Wahl von Stil und Stärke, kein Fortschritt'];
    if (e === 'fitness') return ['EISENWERK', 'Bodo · Fitnessstudio', 'Krafttraining: Schlagkraft und Muskeln · Kardio: Kondition · je 25 Energie'];
    if (e === 'home') return ['ZUHAUSE', 'Bett, Spind und Kalender', 'Schlafen beendet den Tag · im Spind legst du fest, was auf J, K, L liegt'];
    const g = GYMS[e];
    const p = activeProfile(this.ctx);
    const r = p.ranks[e]?.rank ?? 0;
    return [g.name.toUpperCase(), `${g.trainer.name} · ${STYLES[e].name} · ${rankName(e, r)}`,
      `Übungen: ${DRILL_INFO[g.drills[0]].name}, ${DRILL_INFO[g.drills[1]].name} · Sparring · Schnelltraining`];
  }

  private actors(): Actor[] {
    const p = activeProfile(this.ctx);
    const c = p.career;
    const w = this.w;
    const out: Actor[] = [];
    PATHS.forEach((_, i) => {
      const q = pedestrianAt(i, townClock);
      out.push({ x: q.x, y: q.y, look: PEOPLE[i % PEOPLE.length], dir: facingOf(q.vx, q.vy, 'down'), phase: townClock * 0.17 + i });
    });
    crowdAt(weekdayOf(c) === FIGHT_DAY).forEach((q, i) => {
      out.push({ x: q.x, y: q.y, look: PEOPLE[(i + 3) % PEOPLE.length], dir: i % 3 === 0 ? 'left' : 'up', phase: 0 });
    });
    const hs = hangouts(c);
    const talking = nearHangout(hs, w.x, w.y);
    for (const h of hs) {
      const o = ROSTER.find((r) => r.id === h.id);
      if (!o) continue;
      out.push({ x: h.x, y: h.y, look: townLook(o.appearance, o.accessories), dir: facingOf(w.x - h.x, w.y - h.y, 'down'), phase: 0,
        bubble: talking === h ? streetLine(c, h.id) : undefined, who: `„${o.nickname}“` });
    }
    out.push({ x: w.x, y: w.y, look: townLook(p.appearance, [], p.fitness.muscle), dir: w.dir, phase: w.phase, ghost: true });
    return out;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const p = activeProfile(this.ctx);
    const c = p.career;
    const near = this.near;
    drawTown(ctx, { ...this.cam, t: this.t, actors: this.actors(), saturday: weekdayOf(c) === FIGHT_DAY, near, cat: catAt(c) });

    panel(ctx, { x: 12, y: 8, w: 236, h: fightTonight(c) ? 162 : 132 }, false, 0.7);
    text(ctx, p.name.toUpperCase(), 24, 36, 26, '#ffffff', 'left');
    text(ctx, `Grundstil ${STYLES[p.baseStyle].name}`, 24, 60, 16, '#bdbdbd', 'left', UI_FONT, false);
    text(ctx, dayLabel(c), 24, 88, 18, '#ffffff', 'left', UI_FONT);
    drawEnergy(ctx, 24, 104, 200, c.energy);
    if (fightTonight(c)) text(ctx, 'Heute Kampfabend!', 24, 156, 22, '#ffca28', 'left');

    if (near && !this.map) {
      const [title, sub, more] = this.info(near);
      // Steht die Figur unten im Bild (Türen am Stadtrand), rückt die Info nach oben, damit sie die Figur nicht verdeckt.
      const low = this.w.y - this.cam.camY > VIEW_H - 220;
      const r = { x: VIEW_W / 2 - 360, y: low ? 120 : VIEW_H - 150, w: 720, h: 100 };
      panel(ctx, r, false, 0.82);
      text(ctx, title, VIEW_W / 2, r.y + 28, 32, ACCENT);
      text(ctx, sub, VIEW_W / 2, r.y + 60, 19, '#ffffff', 'center', UI_FONT, false);
      text(ctx, more, VIEW_W / 2, r.y + 84, 15, '#bdbdbd', 'center', UI_FONT, false);
    }
    if (this.bannerT > 0 && !this.map) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, this.bannerT / 30);
      text(ctx, nameOf(this.where), VIEW_W / 2, 74, 44, '#ffffff');
      ctx.restore();
    }
    drawMiniMap(ctx, this.w.x, this.w.y, this.w.dir);
    if (this.map) {
      drawBigMap(ctx, this.w.x, this.w.y, this.w.dir);
      footer(ctx, MAP_FOOTER);
    } else footer(ctx, FOOTER);
  }
}

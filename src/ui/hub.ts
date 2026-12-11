import type { KeyboardInput } from '../core/input';
import { DRILL_INFO } from '../drills/info';
import { GYMS } from '../gyms/data';
import { rankName } from '../progress/training';
import { VIEW_H, VIEW_W } from '../render/arena';
import { DOOR_GAP, HUB_ENTRIES, STREET_Y, doorX, drawHubScene, streetWidth, type HubEntry } from '../render/hubScene';
import { text } from '../render/hud';
import { STYLES } from '../sim/styles';
import { dayLabel, drawEnergy, fightTonight } from './careerWidgets';
import { activeProfile, type GameContext } from './context';
import { GymScreen } from './gym';
import { HomeScreen } from './home';
import type { Screen } from './screens';
import { FightNightScreen } from './fightnight';
import { RankingScreen } from './ranking';
import { ACCENT, UI_FONT, appearanceLook, drawFighterIdle, footer, panel, wrap } from './widgets';

const WALK = 14;

/** Das Viertel: eine nächtliche Straße mit sieben Gym-Türen, dem Underground und dem Spind. */
export class HubScreen implements Screen {
  readonly name = 'hub';
  private index: number;
  private t = 0;
  private posX: number;
  private camX: number;
  private facing: 1 | -1 = 1;
  private walking = 0;

  constructor(private ctx: GameContext, private back: () => Screen, start = 0) {
    this.index = Math.max(0, Math.min(HUB_ENTRIES.length - 1, start));
    this.posX = doorX(this.index);
    this.camX = this.targetCam();
  }

  private targetCam(): number {
    return Math.max(0, Math.min(streetWidth() - VIEW_W, this.posX - VIEW_W / 2));
  }

  private open(i: number): Screen | null {
    const e = HUB_ENTRIES[i];
    const here = () => new HubScreen(this.ctx, this.back, i);
    if (e === 'underground') return fightTonight(activeProfile(this.ctx).career) ? new FightNightScreen(this.ctx, here) : new RankingScreen(this.ctx, here);
    if (e === 'home') return new HomeScreen(this.ctx, here);
    return new GymScreen(this.ctx, e, here);
  }

  tick(input: KeyboardInput): Screen | null {
    this.t++;
    const keys = input.consumeKeys();
    input.consumeText();
    input.sample();
    if (keys.has('ArrowLeft')) this.index = wrap(this.index, -1, HUB_ENTRIES.length);
    if (keys.has('ArrowRight')) this.index = wrap(this.index, 1, HUB_ENTRIES.length);
    const target = doorX(this.index);
    const d = target - this.posX;
    if (Math.abs(d) > 1) {
      this.facing = d > 0 ? 1 : -1;
      this.posX += Math.sign(d) * Math.min(Math.abs(d), WALK + Math.abs(d) * 0.04);
      this.walking++;
    } else {
      this.posX = target;
      this.walking = 0;
    }
    this.camX += (this.targetCam() - this.camX) * 0.18;
    if (keys.has('Enter') || keys.has('Space') || keys.has('KeyJ')) return this.open(this.index);
    if (keys.has('Escape')) return this.back();
    return null;
  }

  click(x: number, y: number): Screen | null {
    if (y < 180 || y > STREET_Y + 40) return null;
    const wx = x + this.camX;
    const i = Math.round((wx - doorX(0)) / DOOR_GAP);
    if (i < 0 || i >= HUB_ENTRIES.length || Math.abs(wx - doorX(i)) > DOOR_GAP / 2 - 20) return null;
    if (i === this.index) return this.open(i);
    this.index = i;
    return null;
  }

  private info(e: HubEntry): [string, string, string] {
    if (e === 'underground') return ['UNDERGROUND', 'Rangliste, Angebote des Veranstalters, Kampfabend am Samstag', 'Trainingskampf: freie Wahl von Stil und Stärke, kein Fortschritt'];
    if (e === 'home') return ['ZUHAUSE', 'Bett, Spind und Kalender', 'Schlafen beendet den Tag · im Spind legst du fest, was auf J, K, L liegt'];
    const g = GYMS[e];
    const p = activeProfile(this.ctx);
    const r = p.ranks[e]?.rank ?? 0;
    return [g.name.toUpperCase(), `${g.trainer.name} · ${STYLES[e].name} · ${rankName(e, r)}`,
      `Übungen: ${DRILL_INFO[g.drills[0]].name}, ${DRILL_INFO[g.drills[1]].name} · Sparring · Schnelltraining`];
  }

  draw(ctx: CanvasRenderingContext2D): void {
    drawHubScene(ctx, this.t, this.camX, this.index);
    const p = activeProfile(this.ctx);
    const sx = this.posX - this.camX;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(sx, STREET_Y + 26, 40, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    const stride = this.walking ? Math.sin(this.walking * 0.35) : 0;
    ctx.save();
    ctx.translate(sx, STREET_Y + 24);
    ctx.rotate(stride * 0.02);
    drawFighterIdle(ctx, appearanceLook(p.appearance), STYLES[p.baseStyle].stance, 0, -Math.abs(stride) * 3, this.t, 0.85, this.facing);
    ctx.restore();

    const [title, sub, more] = this.info(HUB_ENTRIES[this.index]);
    const r = { x: VIEW_W / 2 - 360, y: VIEW_H - 150, w: 720, h: 100 };
    panel(ctx, r, false, 0.82);
    text(ctx, title, VIEW_W / 2, r.y + 28, 32, ACCENT);
    text(ctx, sub, VIEW_W / 2, r.y + 60, 19, '#ffffff', 'center', UI_FONT, false);
    text(ctx, more, VIEW_W / 2, r.y + 84, 15, '#bdbdbd', 'center', UI_FONT, false);
    text(ctx, p.name.toUpperCase(), 24, 30, 26, '#ffffff', 'left');
    text(ctx, `Grundstil ${STYLES[p.baseStyle].name}`, 24, 58, 16, '#bdbdbd', 'left', UI_FONT, false);
    const c = p.career;
    text(ctx, dayLabel(c), 24, 88, 18, '#ffffff', 'left', UI_FONT);
    drawEnergy(ctx, 24, 110, 200, c.energy);
    if (fightTonight(c)) text(ctx, 'Heute Kampfabend!', 24, 158, 22, '#ffca28', 'left');
    footer(ctx, '←/→ gehen · Enter hinein · Esc Titelbild');
  }
}

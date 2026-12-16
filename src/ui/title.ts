import type { KeyboardInput } from '../core/input';
import { VIEW_W } from '../render/arena';
import { text } from '../render/hud';
import { FIGHT_STYLES, STYLE_ORDER } from '../sim/styles';
import type { Enter, GameContext } from './context';
import { SelectScreen, type Screen } from './screens';
import { LessonScreen } from './lesson';
import { ModesScreen } from './modes';
import { SlotScreen } from './slots';
import { ACCENT, UI_FONT, backdrop, button, footer, inRect, wrap, type Rect } from './widgets';

const OPTIONS = ['MEIN KÄMPFER', 'SCHNELLKAMPF', 'ERSTER ABEND', 'SPIELMODI'] as const;
const SCENE_TICKS = 480;

/** Titelbild: eigener Kämpfer (Karriere), Schnellkampf, der erste Abend zum Lernen oder die Spielmodi. */
export class TitleScreen implements Screen {
  readonly name = 'title';
  private index = 0;
  private t = 0;

  constructor(private ctx: GameContext, private enter: Enter) {}

  private rect(i: number): Rect {
    return { x: VIEW_W / 2 - 220, y: 318 + i * 86, w: 440, h: 70 };
  }

  private choose(i: number): Screen | null {
    if (i === 0 && this.ctx.loading) return null;
    if (i === 0) return new SlotScreen(this.ctx, this.enter, () => new TitleScreen(this.ctx, this.enter));
    if (i === 2) return LessonScreen.guest(() => new TitleScreen(this.ctx, this.enter));
    if (i === 3) return new ModesScreen(this.ctx, () => new TitleScreen(this.ctx, this.enter));
    return new SelectScreen(FIGHT_STYLES, () => new TitleScreen(this.ctx, this.enter));
  }

  tick(input: KeyboardInput): Screen | null {
    this.t++;
    const keys = input.consumeKeys();
    input.consumeText();
    input.sample();
    if (keys.has('ArrowUp') || keys.has('ArrowLeft')) this.index = wrap(this.index, -1, OPTIONS.length);
    if (keys.has('ArrowDown') || keys.has('ArrowRight')) this.index = wrap(this.index, 1, OPTIONS.length);
    if (keys.has('Enter') || keys.has('Space') || keys.has('KeyJ')) return this.choose(this.index);
    return null;
  }

  click(x: number, y: number): Screen | null {
    for (let i = 0; i < OPTIONS.length; i++) {
      if (!inRect(this.rect(i), x, y)) continue;
      if (this.index === i) return this.choose(i);
      this.index = i;
    }
    return null;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    // Die Kulissen der sieben Gyms wechseln sich ab, mit kurzer Abblende.
    const gym = STYLE_ORDER[Math.floor(this.t / SCENE_TICKS) % STYLE_ORDER.length];
    const p = (this.t % SCENE_TICKS) / SCENE_TICKS;
    const fade = p < 0.06 ? 1 - p / 0.06 : p > 0.94 ? (p - 0.94) / 0.06 : 0;
    backdrop(ctx, gym, this.t, 0.5 + 0.5 * fade);
    text(ctx, 'UNDERGROUND', VIEW_W / 2, 150, 96, ACCENT);
    text(ctx, 'FIGHT', VIEW_W / 2, 238, 80, '#ffffff');
    text(ctx, 'Trainiere in sieben Gyms. Kämpfe im Untergrund.', VIEW_W / 2, 292, 22, '#e0e0e0', 'center', UI_FONT, false);
    OPTIONS.forEach((o, i) => button(ctx, i === 0 && this.ctx.loading ? 'LADE SPIELSTAND …' : o, this.rect(i), i === this.index, 34));
    footer(ctx, '↑/↓ wählen · Enter bestätigen · M Ton laut/leise/aus · oder mit der Maus');
  }
}

import type { KeyboardInput } from '../core/input';
import { CHALLENGES, ChallengeWatch, judgeChallenge, markDone, readDone } from '../modes/challenges';
import { carryHealth, readBest, survivalFoe, writeBest } from '../modes/survival';
import { champion, createTournament, entrantStyle, playerOpponent, playerStyle, recordPlayer, ROUND_NAMES, ROUND_REACTION, type Tournament } from '../modes/tournament';
import { VIEW_H, VIEW_W, drawArena } from '../render/arena';
import { text } from '../render/hud';
import { scaleStyle } from '../sim/scale';
import { FIGHT_STYLES, STYLES } from '../sim/styles';
import type { Match, StyleId } from '../sim/types';
import { VENUES, type VenueId } from '../sim/venue';
import { DEFAULT_BODY, withBody, type BodyChoice } from '../sim/weightclass';
import type { GameContext } from './context';
import { FightScreen, SelectScreen, quickSetup, type Screen } from './screens';
import { ACCENT, UI_FONT, button, footer, heading, inRect, panel, wrap, type Rect } from './widgets';

const newSeed = () => (Date.now() & 0xffff) + 1;

/** Abgedunkelte Halle als Hintergrund der Modus-Bildschirme. */
function hall(ctx: CanvasRenderingContext2D, t: number, venue: VenueId = 'ring'): void {
  drawArena(ctx, t, 0.3, 1, { venue });
  ctx.fillStyle = 'rgba(8,6,10,0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

const MODES = [
  ['TURNIER', 'Acht Kämpfer, drei Runden bis zum Titel.'],
  ['ÜBERLEBEN', 'Gegner nach Gegner. Dein Leben trägt sich weiter.'],
  ['HERAUSFORDERUNGEN', 'Sechs Aufgaben mit eigenen Regeln.'],
  ['ZWEI SPIELER', 'Zu zweit an einer Tastatur.'],
] as const;

/** Auswahl der Spielmodi. */
export class ModesScreen implements Screen {
  readonly name = 'modes';
  private t = 0;

  /** index: der zuletzt gewählte Modus (nach dem Zurückkommen wieder ausgewählt). */
  constructor(private ctx: GameContext, private back: () => Screen, private index = 0) {}

  private rect(i: number): Rect {
    return { x: VIEW_W / 2 - 260, y: 190 + i * 112, w: 520, h: 70 };
  }

  private here = (): Screen => new ModesScreen(this.ctx, this.back, this.index);

  private choose(i: number): Screen {
    if (i === 0) {
      return new SelectScreen(FIGHT_STYLES, this.here, 'ring', {
        single: true,
        titles: ['TURNIER: WÄHLE DEINEN STIL', ''],
        start: (p1, _p2, venue, bodies) => new TournamentScreen(createTournament(p1, newSeed(), bodies[0]), venue, this.here),
      });
    }
    if (i === 1) {
      return new SelectScreen(FIGHT_STYLES, this.here, 'ring', {
        single: true,
        titles: ['ÜBERLEBEN: WÄHLE DEINEN STIL', ''],
        start: (p1, _p2, venue, bodies) => new SurvivalScreen(this.ctx, p1, venue, newSeed(), this.here, bodies[0]),
      });
    }
    if (i === 2) return new ChallengesScreen(this.ctx, this.here);
    return versusSelect(this.here, 'ring');
  }

  tick(input: KeyboardInput): Screen | null {
    this.t++;
    const keys = input.consumeKeys();
    input.sample();
    if (keys.has('ArrowUp')) this.index = wrap(this.index, -1, MODES.length);
    if (keys.has('ArrowDown')) this.index = wrap(this.index, 1, MODES.length);
    if (keys.has('Escape')) return this.back();
    if (keys.has('Enter') || keys.has('Space') || keys.has('KeyJ')) return this.choose(this.index);
    return null;
  }

  click(x: number, y: number): Screen | null {
    for (let i = 0; i < MODES.length; i++) {
      if (!inRect(this.rect(i), x, y)) continue;
      if (this.index === i) return this.choose(i);
      this.index = i;
    }
    return null;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    hall(ctx, this.t);
    heading(ctx, 'SPIELMODI', 'Kurze Kämpfe ohne Karriere');
    MODES.forEach(([label, line], i) => {
      const r = this.rect(i);
      button(ctx, label, r, i === this.index, 32);
      text(ctx, line, VIEW_W / 2, r.y + r.h + 22, 17, i === this.index ? '#ffffff' : '#9e9e9e', 'center', UI_FONT, false);
    });
    footer(ctx, '↑/↓ wählen · Enter bestätigen · Esc zurück');
  }
}

/** Zwei Spieler wählen nacheinander, dann der Kampf; danach wieder die Auswahl. */
export function versusSelect(back: () => Screen, venue: VenueId, bodies?: [BodyChoice, BodyChoice]): SelectScreen {
  return new SelectScreen(FIGHT_STYLES, back, venue, {
    titles: ['SPIELER 1: WÄHLE DEINEN STIL', 'SPIELER 2: WÄHLE DEINEN STIL'],
    bodies,
    start: (p1, p2, v, b) =>
      new FightScreen({
        ...quickSetup(p1, p2!, newSeed(), back, v, b),
        mode: 'versus',
        versus: true,
        names: ['SPIELER 1', 'SPIELER 2'],
        onEnd: () => versusSelect(back, v, b),
      }),
  });
}

// ---------------------------------------------------------------- Turnier

/** Der Turnierbaum zwischen den Kämpfen. */
export class TournamentScreen implements Screen {
  readonly name = 'tournament';
  private t = 0;
  private note = '';

  constructor(readonly tournament: Tournament, private venue: VenueId, private back: () => Screen) {}

  private get over(): boolean {
    return this.tournament.out || champion(this.tournament) !== null;
  }

  private fight(): Screen {
    const tr = this.tournament;
    const opp = playerOpponent(tr);
    const foe = tr.entrants[opp];
    return new FightScreen({
      p1: playerStyle(tr),
      p2: entrantStyle(tr, opp, tr.round),
      seed: newSeed(),
      names: ['DU', foe.name.toUpperCase()],
      config: { venue: this.venue },
      mode: 'tournament',
      aiReaction: ROUND_REACTION[tr.round],
      onEnd: (m) => this.after(m),
    });
  }

  private after(m: Match): Screen {
    const r = m.result;
    // Unentschieden: dieselbe Paarung nochmal; Abbruch in der Pause gilt als aufgegeben
    if (r && r.winner === null) this.note = 'UNENTSCHIEDEN – NOCHMAL';
    else {
      const won = !!r && r.winner === 0;
      const stage = ROUND_NAMES[this.tournament.round];
      recordPlayer(this.tournament, won);
      this.note = won ? `${stage} GEWONNEN` : r ? '' : 'AUFGEGEBEN';
    }
    this.t = 0;
    return this;
  }

  tick(input: KeyboardInput): Screen | null {
    this.t++;
    const keys = input.consumeKeys();
    input.sample();
    if (keys.has('Escape')) return this.back();
    if (keys.has('Enter') || keys.has('Space') || keys.has('KeyJ')) return this.over ? this.back() : this.fight();
    return null;
  }

  click(): Screen | null {
    return this.over ? this.back() : this.fight();
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const tr = this.tournament;
    hall(ctx, this.t, this.venue);
    const champ = champion(tr);
    const title = champ === 0 ? 'TURNIERSIEGER!' : tr.out ? 'AUSGESCHIEDEN' : ROUND_NAMES[tr.round];
    heading(ctx, title, `Ort: ${VENUES[this.venue].name}${this.note ? ' · ' + this.note : ''}`);
    // Baum: links die acht, dann vier, zwei, einer
    const colX = [150, 470, 790, 1110];
    const ys = (n: number, i: number) => 170 + ((i + 0.5) * 440) / n;
    tr.stages.forEach((stage, c) => {
      stage.forEach((who, i) => {
        const x = colX[c];
        const y = ys(stage.length, i);
        if (c > 0) {
          // Linien von den beiden Herkunftsplätzen
          ctx.strokeStyle = 'rgba(255,255,255,0.25)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          const prevN = tr.stages[c - 1].length;
          ctx.moveTo(colX[c - 1] + 120, ys(prevN, 2 * i));
          ctx.lineTo(x - 140, ys(prevN, 2 * i));
          ctx.lineTo(x - 140, ys(prevN, 2 * i + 1));
          ctx.lineTo(colX[c - 1] + 120, ys(prevN, 2 * i + 1));
          ctx.moveTo(x - 140, y);
          ctx.lineTo(x - 122, y);
          ctx.stroke();
        }
        const e = tr.entrants[who];
        const me = who === 0;
        const r = { x: x - 120, y: y - 22, w: 240, h: 44 };
        panel(ctx, r, me && !tr.out, 0.85);
        text(ctx, e.name.toUpperCase(), x, y - 2, 20, me ? '#66bb6a' : '#ffffff');
        text(ctx, STYLES[e.style]!.name, x, y + 16, 13, '#bdbdbd', 'center', UI_FONT, false);
      });
    });
    if (champ !== null) text(ctx, 'CHAMPION', colX[3], ys(1, 0) - 36, 22, ACCENT);
    const next = this.over ? 'Enter zurück zu den Spielmodi' : `Enter: ${ROUND_NAMES[tr.round]} gegen ${tr.entrants[playerOpponent(tr)].name}`;
    footer(ctx, this.over ? next : `${next} · Esc aufgeben`);
  }
}

// ---------------------------------------------------------------- Überleben

/** Überleben: Gegner nach Gegner, je eine Runde; das Leben trägt sich weiter. */
export class SurvivalScreen implements Screen {
  readonly name = 'survival';
  wins = 0;
  health = 100;
  private ended = false;
  private t = 0;

  constructor(private ctx: GameContext, private style: StyleId, private venue: VenueId, private seed: number, private back: () => Screen,
    private body: BodyChoice = DEFAULT_BODY) {}

  private fight(): Screen {
    const foe = survivalFoe(this.wins, this.seed);
    return new FightScreen({
      p1: withBody(STYLES[this.style]!, this.body),
      p2: withBody(scaleStyle(STYLES[foe.style]!, foe.strength), { cls: this.body.cls, female: foe.female }),
      seed: this.seed + this.wins * 17,
      names: ['DU', `GEGNER ${this.wins + 1}`],
      config: { venue: this.venue, rounds: 1 },
      mode: 'survival',
      aiReaction: foe.reaction,
      p1Health: this.health,
      onEnd: (m) => this.after(m),
    });
  }

  private after(m: Match): Screen {
    const r = m.result;
    if (r && r.winner === 0) {
      this.wins++;
      this.health = carryHealth(m.fighters[0].health);
    } else if (r && r.winner === null) {
      // Unentschieden: derselbe Gegner nochmal, mit dem Leben von jetzt
      this.health = carryHealth(m.fighters[0].health);
    } else {
      this.ended = true;
      writeBest(this.ctx.memory, this.wins);
    }
    this.t = 0;
    return this;
  }

  tick(input: KeyboardInput): Screen | null {
    this.t++;
    const keys = input.consumeKeys();
    input.sample();
    if (keys.has('Escape')) {
      writeBest(this.ctx.memory, this.wins);
      return this.back();
    }
    if (keys.has('Enter') || keys.has('Space') || keys.has('KeyJ')) return this.ended ? this.back() : this.fight();
    return null;
  }

  click(): Screen | null {
    return this.ended ? this.back() : this.fight();
  }

  draw(ctx: CanvasRenderingContext2D): void {
    hall(ctx, this.t, this.venue);
    const best = readBest(this.ctx.memory);
    if (this.ended) {
      heading(ctx, 'ENDE', `${this.wins} ${this.wins === 1 ? 'Sieg' : 'Siege'} in Folge · Bestwert ${Math.max(best, this.wins)}`);
      text(ctx, String(this.wins), VIEW_W / 2, 420, 160, ACCENT);
      footer(ctx, 'Enter zurück zu den Spielmodi');
      return;
    }
    heading(ctx, `KAMPF ${this.wins + 1}`, `${STYLES[this.style]!.name} · ${VENUES[this.venue].name} · Bestwert ${best}`);
    const foe = survivalFoe(this.wins, this.seed);
    text(ctx, `Siege: ${this.wins}`, VIEW_W / 2, 250, 40, '#ffffff');
    // Leben
    const bar = { x: VIEW_W / 2 - 250, y: 300, w: 500, h: 28 };
    ctx.fillStyle = '#333';
    ctx.fillRect(bar.x, bar.y, bar.w, bar.h);
    ctx.fillStyle = this.health > 60 ? '#66bb6a' : this.health > 30 ? '#fdd835' : '#e53935';
    ctx.fillRect(bar.x, bar.y, (bar.w * this.health) / 100, bar.h);
    text(ctx, `LEBEN ${Math.round(this.health)}`, VIEW_W / 2, bar.y + 21, 18, '#ffffff', 'center', UI_FONT);
    text(ctx, `Nächster Gegner: ${STYLES[foe.style]!.name} · Stärke ${Math.round(foe.strength * 100)} %`, VIEW_W / 2, 390, 24, '#e0e0e0', 'center', UI_FONT, false);
    text(ctx, 'Eine Runde. Nach jedem Sieg kommen 25 Leben zurück.', VIEW_W / 2, 430, 18, '#bdbdbd', 'center', UI_FONT, false);
    footer(ctx, 'Enter kämpfen · Esc aufhören');
  }
}

// ---------------------------------------------------------------- Herausforderungen

/** Liste der Herausforderungen mit Haken; nach einem Versuch steht das Ergebnis oben. */
export class ChallengesScreen implements Screen {
  readonly name = 'challenges';
  private t = 0;

  constructor(private ctx: GameContext, private back: () => Screen, private index = 0, private verdict: { ok: boolean; text: string } | null = null) {}

  private rect(i: number): Rect {
    return { x: VIEW_W / 2 - 400, y: 160 + i * 74, w: 800, h: 62 };
  }

  private fight(i: number): Screen {
    const c = CHALLENGES[i];
    const watch = new ChallengeWatch();
    return new FightScreen({
      ...quickSetup(c.p1, c.p2, newSeed(), this.back, c.venue),
      mode: 'challenge',
      p1Health: c.p1Health,
      observe: (m) => watch.observe(m),
      onEnd: (m) => {
        const why = judgeChallenge(c, m, watch);
        if (why === null) markDone(this.ctx.memory, c.id);
        return new ChallengesScreen(this.ctx, this.back, i, { ok: why === null, text: why ?? 'GESCHAFFT!' });
      },
    });
  }

  tick(input: KeyboardInput): Screen | null {
    this.t++;
    const keys = input.consumeKeys();
    input.sample();
    if (keys.has('ArrowUp')) this.index = wrap(this.index, -1, CHALLENGES.length);
    if (keys.has('ArrowDown')) this.index = wrap(this.index, 1, CHALLENGES.length);
    if (keys.has('Escape')) return this.back();
    if (keys.has('Enter') || keys.has('Space') || keys.has('KeyJ')) return this.fight(this.index);
    return null;
  }

  click(x: number, y: number): Screen | null {
    for (let i = 0; i < CHALLENGES.length; i++) {
      if (!inRect(this.rect(i), x, y)) continue;
      if (this.index === i) return this.fight(i);
      this.index = i;
    }
    return null;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    hall(ctx, this.t, CHALLENGES[this.index].venue);
    const done = readDone(this.ctx.memory);
    heading(ctx, 'HERAUSFORDERUNGEN', `${done.size} von ${CHALLENGES.length} geschafft`);
    if (this.verdict) text(ctx, this.verdict.text, VIEW_W / 2, 140, 22, this.verdict.ok ? '#66bb6a' : '#ef9a9a', 'center', UI_FONT);
    CHALLENGES.forEach((c, i) => {
      const r = this.rect(i);
      const sel = i === this.index;
      panel(ctx, r, sel, 0.85);
      text(ctx, done.has(c.id) ? '✓' : '·', r.x + 30, r.y + 40, 30, done.has(c.id) ? '#66bb6a' : '#757575');
      text(ctx, c.name, r.x + 60, r.y + 27, 22, sel ? '#ffffff' : '#e0e0e0', 'left', UI_FONT);
      text(ctx, c.goal, r.x + 60, r.y + 50, 15, '#bdbdbd', 'left', UI_FONT, false);
      text(ctx, `${STYLES[c.p1]!.name} gegen ${STYLES[c.p2]!.name} · ${VENUES[c.venue].name}`, r.x + r.w - 16, r.y + 38, 15, '#ffd54f', 'right', UI_FONT, false);
    });
    footer(ctx, '↑/↓ wählen · Enter versuchen · Esc zurück');
  }
}

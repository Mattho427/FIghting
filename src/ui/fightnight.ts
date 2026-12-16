import { drawTallySheet, tallyNote } from '../render/tallysheet';
import type { KeyboardInput } from '../core/input';
import { ABANDONED, applyFight, settleAbandoned, boutText, fightSetupData, nightCard, opponentLine, outcomeOf, type FightOutcome, type FightReport, type NightCard } from '../career/night';
import { INJURY_SHORT, residual } from '../career/injury';
import { opponentById } from '../career/roster';
import { PLAYER, hashSeed, placeOf, weekOf, type Offer } from '../career/state';
import { careerVenue } from '../career/venue';
import { VENUES } from '../sim/venue';
import { buildStyle } from '../progress/profile';
import { VIEW_H, VIEW_W, drawArena } from '../render/arena';
import { text } from '../render/hud';
import { STYLES } from '../sim/styles';
import type { Match } from '../sim/types';
import { activeProfile, type GameContext } from './context';
import { opponentLook } from './ranking';
import { DocScreen } from './doc';
import { FightScreen, type Screen } from './screens';
import { ACCENT, UI_FONT, playerLook, drawFighterIdle, footer, panel, speech } from './widgets';

export type NightPhase = 'card' | 'faceoff' | 'result';

const RESULT_TITLE: Record<string, string> = { player: 'SIEG', opponent: 'NIEDERLAGE', draw: 'UNENTSCHIEDEN' };

/** Samstag mit Zusage: Plakat des Abends → Gegenüberstellung → Kampf → Ergebnis mit allen Folgen. */
export class FightNightScreen implements Screen {
  readonly name = 'fightnight';
  private _phase: NightPhase = 'card';
  private t = 0;
  private phaseT = 0;
  private readonly offer: Offer | null;
  private readonly card: NightCard;
  private readonly preLine: string;
  private outcome: FightOutcome | null = null;
  private report: FightReport | null = null;

  constructor(private ctx: GameContext, private back: () => Screen) {
    const p = activeProfile(ctx);
    this.offer = p.career.booked;
    this.card = nightCard(p);
    this.preLine = this.offer ? opponentLine(p, this.offer.opponent, 'before') : '';
    if (this.offer?.started) {
      // Der Kampf wurde begonnen, aber nie beendet (neu geladen): zählt als Aufgabe.
      this.outcome = ABANDONED;
      this.report = settleAbandoned(p);
      void ctx.save();
      this._phase = 'result';
    }
  }

  get phase(): NightPhase {
    return this._phase;
  }

  private startFight(): Screen {
    const p = activeProfile(this.ctx);
    const offer = this.offer!;
    const d = fightSetupData(p, offer);
    const opp = opponentById(offer.opponent)!;
    offer.started = true;
    void this.ctx.save();
    return new FightScreen({
      p1: { ...buildStyle(p), drained: d.p1Drained, weightEdge: d.weightEdge, concussion: d.concussion, armHurt: d.armHurt },
      p2: d.p2,
      seed: ((hashSeed(`${p.career.seed}:${p.career.day}`) & 0xffff) + 1) >>> 0,
      names: ['DU', opp.name.toUpperCase()],
      callNames: [p.name.toUpperCase(), `„${opp.nickname.toUpperCase()}“ ${opp.name.toUpperCase()}`],
      mode: 'career',
      p1Stamina: d.stamina,
      p2Stamina: d.p2Stamina,
      p1Wear: d.p1Wear,
      aiReaction: d.reaction,
      crowd: d.crowd,
      accessories: [[], d.accessories],
      config: { venue: careerVenue(p.career, offer) },
      onEnd: (m) => this.finish(m),
    });
  }

  /** Rechnet den Kampf ein und speichert sofort, dann das Ergebnis zeigen. */
  private finish(m: Match): Screen {
    const p = activeProfile(this.ctx);
    this.outcome = outcomeOf(m);
    this.report = applyFight(p, this.outcome);
    void this.ctx.save();
    this._phase = 'result';
    this.phaseT = 0;
    return this;
  }

  private advance(): Screen | null {
    if (!this.offer) return this.back();
    if (this._phase === 'card') {
      this._phase = 'faceoff';
      this.phaseT = 0;
      return null;
    }
    if (this._phase === 'faceoff') return this.startFight();
    return this.phaseT > 20 ? this.leave() : null;
  }

  /** Nach dem Ergebnis: verletzt geht es erst zum Doc ins Hinterzimmer. */
  private leave(): Screen {
    const hurt = this.report?.injuries ?? [];
    return hurt.length ? new DocScreen(this.ctx, this.back, hurt) : this.back();
  }

  tick(input: KeyboardInput): Screen | null {
    this.t++;
    this.phaseT++;
    const keys = input.consumeKeys();
    input.consumeText();
    input.sample();
    if (!this.offer && this._phase !== 'result') return this.back();
    if (keys.has('Enter') || keys.has('Space') || keys.has('KeyJ')) return this.advance();
    if (keys.has('Escape') && this._phase !== 'result') return this.back();
    if (keys.has('Escape') && this._phase === 'result' && this.phaseT > 20) return this.leave();
    return null;
  }

  click(): Screen | null {
    return this.advance();
  }

  get crowdFill(): number {
    return 0.35 + 0.65 * (activeProfile(this.ctx).career.fame / 100);
  }

  private nick(id: string): string {
    return id === PLAYER ? activeProfile(this.ctx).name.toUpperCase() : `„${opponentById(id)?.nickname ?? id}“`;
  }

  private drawCard(ctx: CanvasRenderingContext2D): void {
    const c = activeProfile(this.ctx).career;
    const r = { x: VIEW_W / 2 - 380, y: 60, w: 760, h: 580 };
    ctx.fillStyle = '#1a1214';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 6;
    ctx.strokeRect(r.x + 8, r.y + 8, r.w - 16, r.h - 16);
    text(ctx, 'KAMPFABEND', VIEW_W / 2, r.y + 64, 62, ACCENT);
    text(ctx, `UNDERGROUND · WOCHE ${weekOf(c) + 1} · SAMSTAG`, VIEW_W / 2, r.y + 112, 18, '#ffffff', 'center', UI_FONT);
    if (this.offer) text(ctx, `ORT: ${VENUES[careerVenue(c, this.offer)].name.toUpperCase()}`, VIEW_W / 2, r.y + 138, 16, '#ffd54f', 'center', UI_FONT);
    const ordered = [this.card.main, ...this.card.bouts.filter((b) => b !== this.card.main)];
    ordered.forEach((b, i) => {
      const main = i === 0;
      const y = r.y + (main ? 190 : 220 + i * 85);
      const own = b.a === PLAYER;
      if (main) text(ctx, 'HAUPTKAMPF', VIEW_W / 2, y - 44, 16, '#ffd54f', 'center', UI_FONT);
      if (own) {
        ctx.fillStyle = 'rgba(229,57,53,0.25)';
        ctx.fillRect(r.x + 40, y - 30, r.w - 80, 60);
      }
      const size = main ? 34 : 24;
      text(ctx, this.nick(b.a), VIEW_W / 2 - 50, y, size, own ? '#a5d6a7' : '#ffffff', 'right');
      text(ctx, 'VS', VIEW_W / 2, y, size * 0.7, ACCENT);
      text(ctx, this.nick(b.b), VIEW_W / 2 + 50, y, size, '#ffffff', 'left');
      text(ctx, `Platz ${placeOf(c, b.a)}`, VIEW_W / 2 - 50, y + size * 0.75, 12, '#bdbdbd', 'right', UI_FONT, false);
      text(ctx, `Platz ${placeOf(c, b.b)}`, VIEW_W / 2 + 50, y + size * 0.75, 12, '#bdbdbd', 'left', UI_FONT, false);
    });
    footer(ctx, 'Enter: zur Gegenüberstellung · Esc zurück in die Stadt');
  }

  private drawFaceoff(ctx: CanvasRenderingContext2D): void {
    const p = activeProfile(this.ctx);
    const c = p.career;
    const offer = this.offer!;
    const o = opponentById(offer.opponent)!;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawFighterIdle(ctx, playerLook(p), STYLES[p.baseStyle].stance, 430, 640, this.t, 1.1, 1);
    drawFighterIdle(ctx, opponentLook(o), STYLES[o.baseStyle].stance, 850, 640, this.t, 1.1, -1);
    speech(ctx, this.preLine, 850, 410, 20);
    text(ctx, 'DU', 430, 90, 40, '#a5d6a7');
    text(ctx, `Platz ${placeOf(c, PLAYER)} · ${STYLES[p.baseStyle].name}`, 430, 126, 16, '#ffffff', 'center', UI_FONT, false);
    text(ctx, `„${o.nickname.toUpperCase()}“`, 850, 90, 36, o.rival ? '#f48fb1' : ACCENT);
    text(ctx, `${o.name} · Platz ${placeOf(c, o.id)} · ${STYLES[o.baseStyle].name}`, 850, 126, 16, '#ffffff', 'center', UI_FONT, false);
    text(ctx, 'VS', VIEW_W / 2, 200, 60, ACCENT);
    text(ctx, offer.underdog ? 'Du bist Außenseiter' : 'Du bist Favorit', VIEW_W / 2, 250, 18, '#ffca28', 'center', UI_FONT);
    text(ctx, `${offer.mainEvent ? 'Hauptkampf' : 'Vorkampf'} · 3 × 2 Minuten · deine Ausdauer ${Math.max(60, c.energy)}`,
      VIEW_W / 2, 278, 15, '#e0e0e0', 'center', UI_FONT, false);
    const hurt = c.injuries.filter((i) => residual(i, c.day) > 0).map((i) => INJURY_SHORT[i.kind]);
    if (hurt.length) {
      text(ctx, `angeschlagen: ${hurt.join(', ')}${offer.numbed ? ' · mit Spritze' : ''}`, VIEW_W / 2, 304, 15, '#ff8a65', 'center', UI_FONT, false);
    }
    footer(ctx, 'Enter: Kampf! · Esc zurück in die Stadt');
  }

  private drawResult(ctx: CanvasRenderingContext2D): void {
    const out = this.outcome!;
    const rep = this.report!;
    const o = opponentById(this.offer!.opponent)!;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const r = { x: 80, y: 50, w: 700, h: 600 };
    panel(ctx, r, true, 0.92);
    const title = out.method === 'Aufgegeben' ? 'AUFGEGEBEN' : RESULT_TITLE[out.winner ?? 'draw'];
    const col = out.winner === 'player' ? '#a5d6a7' : out.winner === 'opponent' ? '#ef9a9a' : '#ffffff';
    text(ctx, title, r.x + r.w / 2, r.y + 56, 56, col);
    text(ctx, out.method === 'Aufgegeben' ? 'Du hast den Kampf abgebrochen – das zählt als Niederlage.' : `gegen „${o.nickname}“ · ${out.method}`,
      r.x + r.w / 2, r.y + 104, 18, '#ffffff', 'center', UI_FONT, false);
    const sign = (v: number) => (v > 0 ? `+${v}` : `${v}`);
    const rows: [string, string, string][] = [
      ['Platz', rep.placeBefore === rep.placeAfter ? `${rep.placeAfter}` : `${rep.placeBefore} → ${rep.placeAfter}`,
        rep.placeAfter < rep.placeBefore ? '#a5d6a7' : rep.placeAfter > rep.placeBefore ? '#ef9a9a' : '#ffffff'],
      ['Bekanntheit', sign(rep.fame), rep.fame > 0 ? '#a5d6a7' : rep.fame < 0 ? '#ef9a9a' : '#ffffff'],
      ['Respekt', sign(rep.respect), rep.respect > 0 ? '#a5d6a7' : rep.respect < 0 ? '#ef9a9a' : '#ffffff'],
    ];
    rows.forEach(([k, v, c], i) => {
      text(ctx, k, r.x + 200, r.y + 160 + i * 40, 22, '#bdbdbd', 'left', UI_FONT);
      text(ctx, v, r.x + 500, r.y + 160 + i * 40, 26, c, 'right');
    });
    text(ctx, 'DIE ANDEREN KÄMPFE', r.x + r.w / 2, r.y + 310, 18, ACCENT);
    rep.results.forEach((b, i) => text(ctx, boutText(b), r.x + r.w / 2, r.y + 346 + i * 28, 16, '#e0e0e0', 'center', UI_FONT, false));
    if (!rep.results.length) text(ctx, '–', r.x + r.w / 2, r.y + 346, 16, '#e0e0e0', 'center', UI_FONT, false);
    // mit Zettel tritt der Gegner zur Seite, der Zettel liegt dazwischen
    const ox = out.tally ? 1150 : 1020;
    drawFighterIdle(ctx, opponentLook(o), STYLES[o.baseStyle].stance, ox, 640, this.t, 1, -1);
    speech(ctx, rep.line, ox, 400, 20);
    if (out.tally) drawTallySheet(ctx, 795, 392, 'Gesamt', out.tally[0], out.tally[1], tallyNote(out.tally[0], out.tally[1]));
    footer(ctx, 'Enter zurück in die Stadt');
  }

  draw(ctx: CanvasRenderingContext2D): void {
    drawArena(ctx, this.t, this._phase === 'card' ? 0.2 : 0.6, this.crowdFill, { venue: this.offer ? careerVenue(activeProfile(this.ctx).career, this.offer) : 'ring' });
    if (!this.offer) return;
    if (this._phase === 'card') this.drawCard(ctx);
    else if (this._phase === 'faceoff') this.drawFaceoff(ctx);
    else this.drawResult(ctx);
  }
}

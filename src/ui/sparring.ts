import type { KeyboardInput } from '../core/input';
import { GYMS } from '../gyms/data';
import { buildStyle } from '../progress/profile';
import type { SessionResult } from '../progress/training';
import { train } from '../career/week';
import { VIEW_H, VIEW_W } from '../render/arena';
import { drawGymScene } from '../render/gyms';
import { scaleStyle } from '../sim/scale';
import { STYLES } from '../sim/styles';
import type { Match, StyleId } from '../sim/types';
import { activeProfile, type GameContext } from './context';
import { STOPPAGE_TEXT, type FightSetup, type Screen } from './screens';
import { drawRankUp, drawSessionResult, type ResultSummary } from './session';
import { appearanceLook, pick } from './widgets';

/** Stärke des Sparringspartners: mit dem eigenen Rang im Gym wachsend, höchstens die vollen Stilwerte. */
export function partnerFactor(rank: number): number {
  return Math.min(1, 0.45 + 0.12 * rank);
}

/** Anteil der eigenen Punkte an allen Punkten; ein Sieg zählt mindestens 0.6. Ohne Punkte 0. */
export function sparringQuality(m: Match): number {
  let own = 0;
  let all = 0;
  for (const [a, b] of m.score) {
    own += a;
    all += a + b;
  }
  const share = all > 0 ? own / all : 0;
  return m.result?.winner === 0 ? Math.max(0.6, share) : share;
}

/** Eine Runde gegen einen Partner aus dem Gym: halber Schaden, Kulisse des Gyms, danach EP. */
export function sparringSetup(ctx: GameContext, gym: StyleId, back: () => Screen, seed = (Date.now() & 0xffff) + 1): FightSetup {
  const p = activeProfile(ctx);
  const rank = Math.max(1, p.ranks[gym]?.rank ?? 1);
  return {
    p1: buildStyle(p),
    p2: scaleStyle(STYLES[gym], partnerFactor(rank)),
    seed,
    names: ['DU', 'PARTNER'],
    config: { rounds: 1, damageScale: 0.5 },
    scene: (c, t) => {
      drawGymScene(c, gym, t);
      // Kulisse etwas abdunkeln, damit die beiden Kämpfer vor den Trainierenden im Hintergrund klar zu sehen sind
      c.fillStyle = 'rgba(0,0,0,0.28)';
      c.fillRect(0, 0, VIEW_W, VIEW_H);
    },
    mode: 'sparring',
    onEnd: (m) => (m.result ? new SparringResultScreen(ctx, gym, m, back) : back()),
  };
}

export type SparringPhase = 'result' | 'rankUp';

/** Nach dem Sparring: Punkte, EP und Zuwachs, Satz vom Trainer, bei Bedarf der Rangaufstieg. */
export class SparringResultScreen implements Screen {
  readonly name = 'sparringResult';
  readonly session: SessionResult;
  readonly quality: number;
  private _phase: SparringPhase = 'result';
  private phaseT = 0;
  private t = 0;
  private line: string;

  constructor(private ctx: GameContext, readonly gym: StyleId, readonly match: Match, private back: () => Screen) {
    this.quality = sparringQuality(match);
    this.session = train(activeProfile(ctx), gym, 'sparring', this.quality);
    void ctx.save();
    const lines = GYMS[gym].trainer.lines;
    this.line = this.quality >= 0.5 ? pick(lines.praise) : pick(lines.scold);
  }

  get phase(): SparringPhase {
    return this._phase;
  }

  private advance(): Screen | null {
    if (this._phase === 'result' && this.phaseT > 30) {
      if (!this.session.rankUp) return this.back();
      this._phase = 'rankUp';
      this.phaseT = 0;
      this.line = pick(GYMS[this.gym].trainer.lines.rankUp);
      return null;
    }
    if (this._phase === 'rankUp' && this.phaseT > 45) return this.back();
    return null;
  }

  tick(input: KeyboardInput): Screen | null {
    this.t++;
    this.phaseT++;
    const keys = input.consumeKeys();
    input.consumeText();
    input.sample();
    if (keys.has('Enter') || keys.has('Space') || keys.has('KeyJ')) return this.advance();
    return null;
  }

  click(): Screen | null {
    return this.advance();
  }

  private summary(): ResultSummary {
    const m = this.match;
    const r = m.result!;
    let own = 0;
    let other = 0;
    for (const [a, b] of m.score) {
      own += a;
      other += b;
    }
    const won = r.winner === 0;
    let title = 'SPARRING VORBEI';
    let note = r.winner === null ? 'Unentschieden' : won ? 'Nach Punkten vorn' : 'Nach Punkten hinten';
    if (r.method === 'KO' || r.method === 'TKO') {
      title = STOPPAGE_TEXT;
      note = won ? 'Dein Partner war fertig' : 'Du warst fertig';
    } else if (r.method === 'Submission') {
      title = 'ABGEKLOPFT';
      note = won ? 'Dein Partner hat abgeklopft' : 'Du hast abgeklopft';
    }
    return { title, big: `${Math.round(own)} : ${Math.round(other)}`, detail: `${note} · Leistung ${Math.round(this.quality * 100)} %` };
  }

  draw(ctx: CanvasRenderingContext2D): void {
    drawGymScene(ctx, this.gym, this.t);
    if (this._phase === 'rankUp') {
      const p = activeProfile(this.ctx);
      drawRankUp(ctx, this.gym, this.session.rankUp!, appearanceLook(p.appearance), STYLES[p.baseStyle].stance, this.phaseT, this.line);
      return;
    }
    drawSessionResult(ctx, this.gym, this.session, this.summary(), this.phaseT, this.line);
  }
}

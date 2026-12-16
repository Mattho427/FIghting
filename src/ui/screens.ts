import { DEFAULT_BODY, WEIGHT_CLASS_ORDER, weightClass, withBody, type BodyChoice } from '../sim/weightclass';
import type { ControlMode } from '../core/pad';
import { Hall, type Shout } from './hall';
import { drawTallySheet, tallyNote } from '../render/tallysheet';
import { fightTally } from '../sim/tally';
import { cuesFor } from '../audio/cues';
import { sound } from '../audio/sound';
import { AiController } from '../ai/ai';
import type { KeyboardInput } from '../core/input';
import { Animator, drawTurned, type RenderFigure } from '../render/animator';
import { Camera, toScreen, visibleX, type View } from '../render/camera';
import { Ropes } from '../render/ropes';
import { drawVenueBack, drawVenueFront } from '../render/venues';
import { VENUES, VENUE_ORDER, type VenueId } from '../sim/venue';
import { Fx, bloodDrops, impactY } from '../render/fx';
import { hitClass } from '../render/motion/reaction';
import { FigureHistory } from '../render/motion/blend';
import { renderAlpha } from '../core/loop';
import { FLOOR_Y, VIEW_H, VIEW_W, drawArena, drawShadow } from '../render/arena';
import { Flashes, drawLampShadows } from '../render/light';
import { Trails, drawTrails } from '../render/motion/trail';
import { REPLAY_AFTER, REPLAY_BEFORE, REPLAY_TICKS, Recorder, replayView, type ReplayFrame } from './replay';
import type { Accessory } from '../render/accessories';
import { drawFigure, fightLook, type FigureLook } from '../render/figure';
import { Referee } from '../render/referee';
import { REFEREE_Z, byDepth, depthOf, withDepth } from '../render/depth';
import { FONT, controlHints, drawControlHints, drawHud, newHudState, text, type HudState } from '../render/hud';
import { STANCES } from '../render/poses';
import { solvePose } from '../render/skeleton';
import { createMatchFromDefs, stepMatch } from '../sim/match';
import { FIGHT_STYLES, STYLES } from '../sim/styles';
import type { Match, MatchConfig, MatchEvent, MatchResult, Side, StyleDef, StyleId } from '../sim/types';
import { cornerAdvice } from '../sim/corner';
import { JUDGES } from '../sim/judges';

const UI = '"Helvetica Neue", Arial, sans-serif';

export interface Screen {
  readonly name: string;
  /** Ein Simulations-Tick. Gibt einen neuen Bildschirm zurück, um zu wechseln. */
  tick(input: KeyboardInput): Screen | null;
  draw(ctx: CanvasRenderingContext2D): void;
  click?(x: number, y: number): Screen | null;
  /** true, solange Pfeil- und Lauftasten gespielt werden (Taktspiel): dann kein Menü-Klickton. */
  readonly quietKeys?: boolean;
  /** Welche Touch- und Controller-Belegung gilt: 'action' im laufenden Spiel, sonst Menü. */
  readonly controls?: ControlMode;
}

export type FightMode = 'quick' | 'underground' | 'sparring' | 'career' | 'tournament' | 'survival' | 'challenge' | 'versus';

/** Alles, was ein Kampf braucht: fertige Stildaten, Namen, Regeln, Kulisse und wohin es danach geht. */
export interface FightSetup {
  p1: StyleDef;
  p2: StyleDef;
  seed: number;
  /** Namen über den Lebensbalken (der Stilname steht daneben). */
  names: [string, string];
  /** Was der Promoter ruft (Karriere/Underground); ohne: die Namen über den Balken. */
  callNames?: [string, string];
  config?: Partial<MatchConfig>;
  /** Hintergrund statt der Underground-Halle (z. B. das Gym beim Sparring). */
  scene?: (ctx: CanvasRenderingContext2D, t: number) => void;
  mode: FightMode;
  /** Ausdauer, mit der du (Seite 0) startest (Karriere: müde in den Kampf). */
  p1Stamina?: number;
  /** Ausdauer, mit der der Gegner startet (Karriere: hat das Gewicht verfehlt). */
  p2Stamina?: number;
  /** Karriere: alte Verletzungen, mit denen du in den Ring gehst (Cut, Körper, Bein). */
  p1Wear?: { cut: number; body: number; leg: number };
  /** Reaktionszeit der KI in Ticks (Standard 14). */
  aiReaction?: number;
  /** Anteil der Zuschauer in der Halle 0..1 (Standard 1). */
  crowd?: number;
  /** Zubehör (Tattoos, Narben, …) je Seite. */
  accessories?: [Accessory[], Accessory[]];
  /** Nächster Bildschirm nach dem Kampf; m.result ist null, wenn in der Pause abgebrochen wurde. */
  onEnd: (m: Match) => Screen;
  /** Zwei Spieler an einer Tastatur: Seite 1 ohne KI. */
  versus?: boolean;
  /** Leben, mit dem du (Seite 0) startest (Überleben, Herausforderung). */
  p1Health?: number;
  /** Sieht den Kampf nach jedem Simulations-Tick (Herausforderungen). */
  observe?: (m: Match) => void;
}

/** Tastenbelegung zweier Spieler an einer Tastatur (unten im Kampf). */
export const VERSUS_KEYS: [string, string] = [
  'SPIELER 1:  W A S D  ·  F leicht  G schwer  H Kick  ·  E greifen  ·  LEER blocken',
  'SPIELER 2:  Pfeile  ·  J K L (1 2 3)  ·  I (5) greifen  ·  ⇧ rechts (0) blocken',
];

/** Ohne Revanche: dort würde R den Ablauf (Turnierbaum, Serie, Prüfung der Aufgabe) umgehen. */
const NO_REMATCH: FightMode[] = ['tournament', 'survival', 'challenge'];

/** So nass ist die Haut im Regen auf dem Dach. */
const ROOF_WET = 0.7;
/** So lange blinken die Autos nach einem Alarm (Animationsschritte). */
const ALARM_FRAMES = 90;

/** So lange ruft der Promoter vor Karriere- und Underground-Kämpfen (3 s). */
export const PROMOTER_TICKS = 180;
/** Intro ohne Promoter: „RUNDE 1“, dann „KÄMPFT!“. */
const INTRO_TICKS = 110;

/** Was der Promoter `t` Ticks nach Beginn ruft; null, wenn er fertig ist. */
export function promoterLine(t: number, names: [string, string]): { small: string; big: string } | null {
  if (t < 0 || t >= PROMOTER_TICKS) return null;
  if (t < 55) return { small: 'LEUTE! HEUTE NACHT HIER UNTEN:', big: '' };
  if (t < 120) return { small: 'IN DIESER ECKE …', big: `${names[0]}!` };
  return { small: 'UND DA DRÜBEN …', big: `${names[1]}!` };
}

/** Der Name, den der Promoter ruft: groß, aber nie breiter als das Bild. */
function bigCall(ctx: CanvasRenderingContext2D, s: string): void {
  ctx.font = `86px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.lineJoin = 'round';
  ctx.strokeText(s, VIEW_W / 2, 330, 1200);
  ctx.fillStyle = '#ffe082';
  ctx.fillText(s, VIEW_W / 2, 330, 1200);
}

/** Zurufe aus dem Publikum: leicht schräg, steigen etwas auf und verblassen. */
function drawShouts(ctx: CanvasRenderingContext2D, shouts: readonly Shout[]): void {
  for (const sh of shouts) {
    const age = sh.max - sh.life;
    ctx.save();
    ctx.globalAlpha = Math.min(1, sh.life / 20, age / 6);
    ctx.translate(sh.x, sh.y - age * 0.2);
    ctx.rotate(((sh.x % 7) - 3) * 0.02);
    text(ctx, sh.text, 0, 0, 22, '#fff3e0', 'center', UI);
    ctx.restore();
  }
}

/** Schnellkampf: zwei Standard-Stile wie in Etappe 1, danach wieder die Auswahl. */
export function quickSetup(p1: StyleId, p2: StyleId, seed: number, back?: () => Screen, venue: VenueId = 'ring',
  bodies: [BodyChoice, BodyChoice] = [DEFAULT_BODY, DEFAULT_BODY]): FightSetup {
  return {
    p1: withBody(STYLES[p1], bodies[0]), p2: withBody(STYLES[p2], bodies[1]), seed, names: ['DU', 'GEGNER'], mode: 'quick',
    ...(venue === 'ring' ? {} : { config: { venue } }),
    onEnd: () => new SelectScreen(FIGHT_STYLES, back, venue, { bodies }),
  };
}

/** Nachricht, wenn ein Kampf vorzeitig endet: im Sparring bricht der Trainer ab, sonst KO bzw. TKO. */
export const STOPPAGE_TEXT = 'TRAINER BRICHT AB';

export function styleLook(s: StyleDef, alt = false) {
  return {
    outfit: s.outfit,
    colors: alt ? s.altColors : { topColor: s.outfit.topColor, bottomColor: s.outfit.bottomColor, accent: s.outfit.accent },
  };
}

export function statLines(s: StyleDef): [string, number][] {
  const st = s.stats;
  return [
    ['Stand', (st.power + st.speed + st.footwork) / 3],
    ['Clinch', (st.clinch + st.throws) / 2],
    ['Takedown', (st.takedown + st.tdDefense) / 2],
    ['Boden', (st.groundOffense + st.groundDefense + st.submissions) / 3],
    ['Kondition', st.cardio],
  ];
}

// ---------------------------------------------------------------- Auswahl
/** Auswahl für andere Modi: eine Stufe (nur dein Stil), eigene Überschriften, eigener Start. */
export interface SelectOptions {
  single?: boolean;
  titles?: [string, string];
  /** Statt des Schnellkampfs: p2 ist null bei einer Stufe; bodies = Klasse und Körper beider Seiten. */
  start?: (p1: StyleId, p2: StyleId | null, venue: VenueId, bodies: [BodyChoice, BodyChoice]) => Screen;
  /** Klasse und Körper vom letzten Mal. */
  bodies?: [BodyChoice, BodyChoice];
}

/** So viele Stilkarten passen in der Auswahl nebeneinander. */
export const SELECT_CARDS = 7;

export class SelectScreen implements Screen {
  readonly name = 'select';
  private stage: 'player' | 'opponent' = 'player';
  private index = 0;
  private player: StyleId | null = null;
  private t = 0;
  /** erste sichtbare Karte: es passen höchstens SELECT_CARDS nebeneinander */
  private first = 0;
  /** Klasse und Körper je Seite (Q/E, F). */
  private bodies: [BodyChoice, BodyChoice];

  /** back: wohin Esc in der ersten Stufe führt (Titelbild); venue: der zuletzt gewählte Ort. */
  constructor(private styles: StyleId[] = FIGHT_STYLES, readonly back?: () => Screen, private venue: VenueId = 'ring', private opts: SelectOptions = {}) {
    const b = opts.bodies ?? [DEFAULT_BODY, DEFAULT_BODY];
    this.bodies = [{ ...b[0] }, { ...b[1] }];
  }

  private get side(): 0 | 1 {
    return this.stage === 'player' ? 0 : 1;
  }

  private cardRect(slot: number): { x: number; y: number; w: number; h: number } {
    const n = Math.min(SELECT_CARDS, this.styles.length);
    const w = Math.min(165, (VIEW_W - 80) / n - 10);
    const total = n * w + (n - 1) * 10;
    return { x: (VIEW_W - total) / 2 + slot * (w + 10), y: 150, w, h: 330 };
  }

  /** Die sichtbaren Karten mit ihrem Platz. */
  cards(): { id: StyleId; index: number; rect: { x: number; y: number; w: number; h: number } }[] {
    const n = Math.min(SELECT_CARDS, this.styles.length);
    return Array.from({ length: n }, (_, slot) => ({ id: this.styles[this.first + slot], index: this.first + slot, rect: this.cardRect(slot) }));
  }

  /** Blättert nur so weit, dass die gewählte Karte zu sehen ist. */
  private follow(): void {
    const n = Math.min(SELECT_CARDS, this.styles.length);
    if (this.index < this.first) this.first = this.index;
    if (this.index >= this.first + n) this.first = this.index - n + 1;
  }

  private confirm(): Screen | null {
    const id = this.styles[this.index];
    const bodies: [BodyChoice, BodyChoice] = [{ ...this.bodies[0] }, { ...this.bodies[1] }];
    if (this.stage === 'player' && this.opts.single) return this.opts.start?.(id, null, this.venue, bodies) ?? null;
    if (this.stage === 'opponent' && this.opts.start) return this.opts.start(this.player!, id, this.venue, bodies);
    if (this.stage === 'player') {
      this.player = id;
      this.stage = 'opponent';
      return null;
    }
    return new FightScreen(quickSetup(this.player!, id, (Date.now() & 0xffff) + 1, this.back, this.venue, bodies));
  }

  tick(input: KeyboardInput): Screen | null {
    this.t++;
    const keys = input.consumeKeys();
    input.sample();
    const n = this.styles.length;
    if (keys.has('ArrowLeft')) this.index = (this.index + n - 1) % n;
    if (keys.has('ArrowRight')) this.index = (this.index + 1) % n;
    this.follow();
    // ↑/↓ (W/S): den Ort wechseln
    const v = VENUE_ORDER.indexOf(this.venue);
    if (keys.has('ArrowUp') || keys.has('KeyW')) this.venue = VENUE_ORDER[(v + VENUE_ORDER.length - 1) % VENUE_ORDER.length];
    if (keys.has('ArrowDown') || keys.has('KeyS')) this.venue = VENUE_ORDER[(v + 1) % VENUE_ORDER.length];
    // Q/E: Gewichtsklasse, F: Kämpfer oder Kämpferin (für die Seite, die gerade wählt)
    const b = this.bodies[this.side];
    const c = WEIGHT_CLASS_ORDER.indexOf(b.cls);
    if (keys.has('KeyQ')) b.cls = WEIGHT_CLASS_ORDER[(c + WEIGHT_CLASS_ORDER.length - 1) % WEIGHT_CLASS_ORDER.length];
    if (keys.has('KeyE')) b.cls = WEIGHT_CLASS_ORDER[(c + 1) % WEIGHT_CLASS_ORDER.length];
    if (keys.has('KeyF')) b.female = !b.female;
    if (keys.has('Escape') && this.stage === 'player' && this.back) return this.back();
    if (keys.has('Escape') && this.stage === 'opponent') this.stage = 'player';
    if (keys.has('Enter') || keys.has('Space') || keys.has('KeyJ')) return this.confirm();
    return null;
  }

  click(x: number, y: number): Screen | null {
    // Klassenzeile (für Touch ohne Q/E/F): links die Klasse weiterschalten, rechts Kämpfer/Kämpferin
    if (y >= 118 && y <= 148 && Math.abs(x - VIEW_W / 2) <= 220) {
      const b = this.bodies[this.side];
      if (x < VIEW_W / 2 + 40) b.cls = WEIGHT_CLASS_ORDER[(WEIGHT_CLASS_ORDER.indexOf(b.cls) + 1) % WEIGHT_CLASS_ORDER.length];
      else b.female = !b.female;
      return null;
    }
    for (const { index, rect: r } of this.cards()) {
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        if (this.index === index) return this.confirm();
        this.index = index;
        return null;
      }
    }
    // Pfeile links und rechts neben den Karten blättern
    const row = y >= 150 && y <= 480;
    if (row && x < this.cardRect(0).x) this.index = (this.index + this.styles.length - 1) % this.styles.length;
    else if (row && x > this.cardRect(this.cards().length - 1).x + this.cardRect(0).w) this.index = (this.index + 1) % this.styles.length;
    this.follow();
    return null;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    drawArena(ctx, this.t, 0.2, 1, { venue: this.venue });
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    text(ctx, 'UNDERGROUND FIGHT', VIEW_W / 2, 54, 58, '#e53935');
    const titles = this.opts.titles ?? ['WÄHLE DEINEN STIL', 'WÄHLE DEINEN GEGNER'];
    text(ctx, this.stage === 'player' ? titles[0] : titles[1], VIEW_W / 2, 104, 28, '#ffffff');
    const body = this.bodies[this.side];
    const wc = weightClass(body.cls);
    text(ctx, `KLASSE: ${wc.name} (${wc.kg} kg) · ${body.female ? 'KÄMPFERIN' : 'KÄMPFER'}`, VIEW_W / 2, 134, 17, '#ffd54f', 'center', UI, false);
    const shown = this.cards();
    if (this.first > 0) text(ctx, '◀', shown[0].rect.x - 22, 316, 30, '#e53935');
    if (this.first + shown.length < this.styles.length) text(ctx, '▶', shown[shown.length - 1].rect.x + shown[0].rect.w + 22, 316, 30, '#e53935');
    shown.forEach(({ id, index, rect: r }) => {
      const s = STYLES[id]!;
      const sel = index === this.index;
      ctx.fillStyle = sel ? 'rgba(229,57,53,0.25)' : 'rgba(20,18,22,0.85)';
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = sel ? '#e53935' : 'rgba(255,255,255,0.15)';
      ctx.lineWidth = sel ? 3 : 1;
      ctx.strokeRect(r.x, r.y, r.w, r.h);
      if (this.player === id && this.stage === 'opponent') text(ctx, this.opts.titles ? 'SP 1' : 'DU', r.x + 22, r.y + 18, 16, '#66bb6a');
      const alt = this.stage === 'opponent' && this.player === id;
      const bounce = sel ? Math.sin(this.t * 0.15) * 2 : 0;
      ctx.save();
      ctx.translate(r.x + r.w / 2, r.y + 222 + bounce);
      ctx.scale(0.95, 0.95);
      drawFigure(ctx, solvePose(STANCES[s.stance], 0, 0, 1), styleLook(withBody(s, body), alt));
      ctx.restore();
      text(ctx, s.name.toUpperCase(), r.x + r.w / 2, r.y + 246, 22, sel ? '#ffffff' : '#cfcfcf');
      statLines(s).forEach(([label, v], k) => {
        const yy = r.y + 266 + k * 12;
        ctx.font = `10px ${UI}`;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#9e9e9e';
        ctx.fillText(label, r.x + 8, yy + 4);
        ctx.fillStyle = '#333';
        ctx.fillRect(r.x + 62, yy, r.w - 70, 6);
        ctx.fillStyle = v > 70 ? '#66bb6a' : v > 40 ? '#fdd835' : '#e57373';
        ctx.fillRect(r.x + 62, yy, ((r.w - 70) * v) / 100, 6);
      });
    });
    const cur = STYLES[this.styles[this.index]]!;
    text(ctx, cur.description, VIEW_W / 2, 500, 20, '#e0e0e0', 'center', UI);
    const place = VENUES[this.venue];
    text(ctx, `ORT: ${place.name.toUpperCase()}`, VIEW_W / 2 - 10, 530, 18, '#ffd54f', 'right', UI);
    text(ctx, place.line, VIEW_W / 2 + 10, 530, 15, '#cfcfcf', 'left', UI, false);
    text(ctx, '← → wählen   ·   ↑ ↓ Ort   ·   Q E Klasse   ·   F Kämpfer/in   ·   ENTER bestätigen' + (this.stage === 'opponent' ? '   ·   ESC zurück' : ''), VIEW_W / 2, 554, 16, '#bdbdbd', 'center', UI, false);
    // Steuerung
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(140, 566, VIEW_W - 280, 146);
    const lines = [
      'STAND:  A D bewegen   J leicht   K schwer   L Kick   S ducken   LEERTASTE blocken',
      'TAKTIK:  W Auslage wechseln / aus den Seilen drehen   S+J Finte   –   Abstand zählt: zu weit streift nur',
      'GREIFEN:  I Clinch   zum Gegner laufen + I Takedown   –   LEERTASTE, wenn er schießt: Sprawl',
      'CLINCH:  J/K/L kurze Schläge, Knie   I Takedown/Wurf   W halten: lösen   (BJJ: S+I Guard ziehen)',
      'BODEN:  I Pass/Sweep/Befreien   L Submission   J/K Schläge   W aufstehen   LEERTASTE in der gelben Zone',
      'SUBMISSION:  im Takt des Rings drücken   ·   ESC im Kampf: Pause',
    ];
    lines.forEach((l, i) => text(ctx, l, VIEW_W / 2, 584 + i * 21, 15, '#eeeeee', 'center', UI, false));
  }
}

// ---------------------------------------------------------------- Kampf
interface Popup {
  /** In Weltkoordinaten (an einem Kämpfer), wird mit der Kamera umgerechnet. */
  world?: boolean;
  text: string;
  x: number;
  y: number;
  size: number;
  color: string;
  life: number;
  max: number;
}

/** Trefferstopp in Bildschirm-Ticks: harter Treffer, und Konter, Niederschlag oder weggeknicktes Bein. */
export const HITSTOP_HARD = 4;
export const HITSTOP_BIG = 6;

/** Bildschirm-Ticks der K.o.-Zeitlupe (ein Drittel davon sind Animationsschritte). */
const SLOWMO_TICKS = 90;

const BIG_EVENTS = new Set(['takedown', 'throw', 'sprawl', 'knockdown', 'sweep', 'subStart', 'tap', 'subEscape', 'escape',
  'position', 'refStandup', 'refBreak', 'roundEnd', 'roundStart', 'ko', 'tko', 'pullGuard', 'followDown', 'standup', 'clinch', 'breakClinch', 'getUp', 'defended',
  'legBuckle', 'liverShot', 'feinted', 'cut', 'doctor']);

export class FightScreen implements Screen {
  readonly name = 'fight';
  readonly match: Match;
  private ai: AiController;
  private anim = new Animator();
  private hud: HudState;
  private popups: Popup[] = [];
  private alarmLeft = 0;
  /** Treffer-Blitze, Funken, Tropfen und Flecken auf der Matte. */
  private fx = new Fx();
  /** Kamerablitze im Publikum (nur in der Arena, nicht im Sparring). */
  private flashes = new Flashes();
  /** Wischspuren schneller Fäuste und Füße. */
  private trails = new Trails();
  /** Trefferstopp: verbleibende Ticks, in denen Simulation und Figuren stillstehen. */
  private stop = 0;
  /** In diesem Tick stand alles still (dann kein neuer Animationsschritt, kein Zwischenbild). */
  private frozen = false;
  /** Aufzeichnung für die K.o.-Wiederholung (nur in der Arena, nicht im Sparring). */
  private recorder = new Recorder();
  /** Wer beim K.o. getroffen wurde (dorthin schaut die Wiederholung). */
  private koLoser: Side = 1;
  /** Die laufende Wiederholung; `done`, sobald sie gezeigt (oder übersprungen) wurde. */
  private replay: { frames: ReplayFrame[]; t: number; shown: number; history: FigureHistory; trails: Trails; fx: Fx } | null = null;
  private replayDone = false;
  /** K.o.-Zeitlupe: verbleibende Bildschirm-Ticks und Phase (0 = Animationsschritt). */
  private slowTicks = 0;
  /** 0..1: wie sehr die vordere Reihe gerade aufspringt (harter Treffer, Niederschlag). */
  private _cheer = 0;
  private slowPhase = 0;
  /** Runde, nach der der Ringarzt in der Pause nachgesehen hat. */
  private doctorRound = -1;
  /** Animationsschritte (für Zwischenbilder, Kamera und Seile), auch nach Kampfende. */
  private frame = 0;
  private lastSimTick = -1;
  private lastPhase = '';
  private intro = INTRO_TICKS;
  /** Promoter vor dem Kampf (Karriere, Underground in der Halle). */
  private readonly promoter: boolean;
  /** Die Halle: Zurufe, Pfiffe, Brüllen (nicht vor einer Kulisse und nicht im Sparring). */
  private hall: Hall | null;
  private paused = false;

  get controls(): ControlMode {
    return this.paused ? 'menu' : 'action';
  }
  private overTicks = 0;
  /** Ringrichter, nur im Ring: nicht vor einer Szene (Gym) und nicht im Sparring. */
  readonly referee: Referee | null;

  constructor(readonly setup: FightSetup) {
    this.referee = setup.scene || setup.mode === 'sparring' ? null : new Referee();
    this.hall = setup.scene || setup.mode === 'sparring' ? null : new Hall(setup.seed, setup.crowd ?? 1);
    this.promoter = !setup.scene && (setup.mode === 'career' || setup.mode === 'underground');
    if (this.promoter) this.intro += PROMOTER_TICKS;
    this.match = createMatchFromDefs(setup.p1, setup.p2, setup.seed, setup.config);
    this.ai = new AiController(setup.seed * 31 + 7, setup.aiReaction ?? 14);
    if (setup.p1Stamina !== undefined) this.match.fighters[0].stamina = Math.max(0, Math.min(100, setup.p1Stamina));
    if (setup.p2Stamina !== undefined) this.match.fighters[1].stamina = Math.max(0, Math.min(100, setup.p2Stamina));
    if (setup.p1Health !== undefined) this.match.fighters[0].health = Math.max(1, Math.min(100, setup.p1Health));
    if (setup.p1Wear) {
      const f = this.match.fighters[0];
      const w = (v: number) => Math.max(0, Math.min(100, v));
      f.cut = w(setup.p1Wear.cut);
      f.body = w(setup.p1Wear.body);
      f.leg = w(setup.p1Wear.leg);
    }
    this.hud = newHudState(setup.names);
    this.captureFigures();
  }

  get mode(): FightMode {
    return this.setup.mode;
  }

  get aiReaction(): number {
    return this.ai.reaction;
  }

  /** Neuer Kampf mit denselben Einstellungen (Revanche). */
  rematch(): FightScreen {
    return new FightScreen({ ...this.setup, seed: (Date.now() & 0xffff) + 3 });
  }

  /** Eingaben verwerfen (Pause, Wiederholung), bei zwei Spielern für beide. */
  private drain(input: KeyboardInput): void {
    if (this.setup.versus) input.sampleVersus();
    else input.sample();
  }

  tick(input: KeyboardInput): Screen | null {
    const keys = input.consumeKeys();
    const m = this.match;
    if (this.replay) {
      // Wiederholung: Enter, Leertaste oder Esc überspringen
      this.drain(input);
      if (keys.has('Enter') || keys.has('Space') || keys.has('Escape')) return this.leave();
      this.replay.t++;
      this.stepReplay();
      if (this.replay.t >= REPLAY_TICKS) return this.leave();
      return null;
    }
    if (this.paused) {
      this.drain(input);
      if (keys.has('Escape')) this.paused = false;
      if (keys.has('KeyQ') || keys.has('Enter')) return this.setup.onEnd(m);
      return null;
    }
    if (keys.has('Escape') && !m.result) {
      this.paused = true;
      return null;
    }
    this.frozen = false;
    if (this.stop > 0) {
      // Trefferstopp: nichts rechnet weiter; Tipper bleiben in der Eingabe liegen, bis es weitergeht
      this.stop--;
      this.frozen = true;
      this.fx.step(1);
      this.flashes.step(1, 1);
      return null;
    }
    const [player, second] = this.setup.versus ? input.sampleVersus() : [input.sample(), null];
    if (this.intro > 0) {
      // den Promoter kann man überspringen
      if (this.intro > INTRO_TICKS && (keys.has('Enter') || keys.has('Space'))) this.intro = INTRO_TICKS + 1;
      this.intro--;
      // nach jedem Namen brüllt die Halle
      const pt = INTRO_TICKS + PROMOTER_TICKS - this.intro;
      if (this.promoter && this.intro > INTRO_TICKS && (pt === 55 || pt === 120) && (this.setup.crowd ?? 1) > 0) {
        sound().cues([{ kind: 'roar', power: 0.6 + 0.4 * (this.setup.crowd ?? 1), pan: 0 }]);
        this._cheer = 1;
      }
      if (this.intro === 0) sound().cues([{ kind: 'bell', power: 1, pan: 0 }]);
      return null;
    }
    if (this.slowTicks > 0) {
      this.slowTicks--;
      this.slowPhase = (this.slowPhase + 1) % 3;
    } else this.slowPhase = 0;
    if (this.slowPhase !== 0) {
      // Zeitlupe: nur jeder dritte Bildschirm-Tick ist ein Animationsschritt; Funken und Tropfen fliegen langsam weiter
      this.fx.step(1 / 3);
      this.flashes.step(1 / 3, 1);
      this.overTicks++;
      if (this.overTicks > 150) return this.finish();
      return null;
    }
    stepMatch(m, [player, second ?? this.ai.decide(m, 1)]);
    this.setup.observe?.(m);
    if (this.mode === 'sparring') {
      for (const e of m.events) if (e.type === 'ko' || e.type === 'tko') e.text = STOPPAGE_TEXT;
    }
    this.handleEvents(m.events);
    this.updateEffects(this.slowTicks > 0 ? 1 / 3 : 1);
    if (this.hall) {
      sound().cues(this.hall.step(m));
      if (this.hall.roared) this._cheer = 1;
    }
    if (m.phase === 'roundBreak' && this.lastPhase !== 'roundBreak') this.fx.newRound();
    this.lastPhase = m.phase;
    const ko = m.events.find((e) => e.type === 'ko' || e.type === 'tko');
    if (ko) {
      this.slowTicks = SLOWMO_TICKS;
      this.slowPhase = 0;
      this.camera.kick(0.12);
      this.camera.focus(ko.side === undefined ? null : ((1 - ko.side) as Side));
    }
    if (m.result) {
      this.overTicks++;
      if (this.overTicks > 150) return this.finish();
    }
    return null;
  }

  /** Kampf vorbei: nach einem K.o. in der Arena zuerst die Wiederholung, dann das Ergebnis. */
  private finish(): Screen | null {
    if (this.records && this.recorder.marked && !this.replayDone) {
      this.replayDone = true;
      const frames = this.recorder.clip(REPLAY_BEFORE, REPLAY_AFTER);
      if (frames.length > 0) {
        this.replay = { frames, t: 0, shown: -1, history: new FigureHistory(), trails: new Trails(), fx: new Fx() };
        this.stepReplay();
        return null;
      }
    }
    return this.leave();
  }

  private leave(): Screen {
    this.replay = null;
    return this.mode === 'sparring' || this.mode === 'career' ? this.setup.onEnd(this.match) : new ResultScreen(this);
  }

  /** Nimmt auf? Nur in der Arena und nicht im Sparring. */
  private get records(): boolean {
    return !this.setup.scene && this.mode !== 'sparring';
  }

  /** Läuft gerade die K.o.-Wiederholung? */
  get replaying(): boolean {
    return this.replay !== null;
  }

  /** Halb so schnell: alle zwei Bildschirm-Ticks ein aufgezeichneter Schritt. */
  private stepReplay(): void {
    const r = this.replay;
    if (!r) return;
    const idx = Math.min(r.frames.length - 1, Math.floor(r.t / 2));
    if (idx !== r.shown) {
      r.shown = idx;
      const fr = r.frames[idx];
      r.history.push(fr.figs, idx);
      const seen = new Set<number>();
      for (const f of fr.figs) {
        if (seen.has(f.side)) continue;
        seen.add(f.side);
        r.trails.push(f.side, solvePose(f.pose, f.ax, f.ay, f.mirror));
      }
      for (const i of fr.impacts) {
        r.fx.impact(i.x, i.y, i.strength, i.counter);
        if (i.mist) r.fx.mist(i.x, i.y, i.mist, i.strength);
      }
    }
    r.fx.step(0.5);
  }

  /** Aussehen eines Kämpfers ohne das, was sich je Bild ändert (Aufblitzen, Bild-Zustand); auf dem Dach nass vom Regen. */
  lookOf(side: Side): FigureLook {
    const fighter = this.match.fighters[side];
    const look = fightLook(fighter, this.match.round);
    if (this.match.config.venue === 'roof') look.sweat = Math.max(look.sweat, ROOF_WET);
    return { outfit: fighter.style.outfit, colors: fighter.colors, accessories: this.setup.accessories?.[side], ...look, mouthguard: fighter.colors.accent };
  }

  /** Animationsschritte bisher (die K.o.-Zeitlupe macht nur jeden dritten Tick einen). */
  get frames(): number {
    return this.frame;
  }

  /** Wie voll die Halle ist (0..1), für Publikum und Ton. */
  get crowdFill(): number {
    return this.setup.crowd ?? 1;
  }

  /** Wie sehr die Zuschauer gerade jubeln (0..1). */
  get cheer(): number {
    return this._cheer;
  }

  /** Verbleibende Ticks des Trefferstopps. */
  get hitstop(): number {
    return this.stop;
  }

  /** Wie viele Kamerablitze es in diesem Kampf schon gab. */
  get flashCount(): number {
    return this.flashes.spawned;
  }

  /** Autoalarm im Parkhaus: 1 beim Auslösen, fällt auf 0 (Blinker). */
  get alarm(): number {
    return this.alarmLeft / ALARM_FRAMES;
  }

  /** Wie viele Schweißtropfen gerade fliegen. */
  get sweatDrops(): number {
    return this.fx.flying;
  }

  /** Wie viele Nebelwolken gerade fliegen. */
  get mist(): number {
    return this.fx.mistCount;
  }

  /** Reagiert auf Ereignisse eines Ticks: Ton, Funken, Tropfen, Einblendungen. */
  handleEvents(events: MatchEvent[]): void {
    sound().cues(cuesFor(events));
    const m = this.match;
    if (!this.setup.scene && this.mode !== 'sparring') this.flashes.trigger(events, this.crowdFill);
    // Trefferstopp bei harten Treffern; beim K.o. übernimmt die Zeitlupe
    if (!events.some((e) => e.type === 'ko' || e.type === 'tko')) {
      for (const e of events) {
        const str = e.strength ?? 0;
        if (e.type === 'counter' && str >= 3) this.stop = Math.max(this.stop, HITSTOP_BIG);
        else if ((e.type === 'hit' || e.type === 'counter') && str >= 5) this.stop = Math.max(this.stop, HITSTOP_HARD);
        if (e.type === 'knockdown' || e.type === 'legBuckle') this.stop = Math.max(this.stop, HITSTOP_BIG);
      }
    }
    for (const e of events) {
      if ((e.type === 'hit' || e.type === 'counter') && e.side !== undefined) {
        const def = this.match.fighters[1 - e.side];
        const by = this.match.fighters[e.side].action;
        const cls = by.kind === 'strike' ? hitClass(by.move) : 'straight';
        const strength = e.strength ?? 2;
        const counter = e.type === 'counter';
        const d = depthOf(def.z);
        // dort, wo der Körper gerade zu sehen ist (harte Treffer schieben ihn ein Stück zurück)
        const bx = def.x + this.anim.knockback(1 - e.side);
        const hx = bx + def.facing * 14 * d.s;
        const hy = FLOOR_Y + d.dy - impactY(cls) * d.s;
        this.fx.impact(hx, hy, strength, counter);
        // feiner Schweißnebel bei Kopf- und Körpertreffern (auch in der Wiederholung)
        const mist: 1 | -1 | undefined = strength >= 3 && cls !== 'low' ? (def.facing === 1 ? -1 : 1) : undefined;
        if (mist) this.fx.mist(hx, hy, mist, strength);
        if (this.records) this.recorder.impact(hx, hy, strength, counter, mist);
        if (strength >= 4 || counter) this.camera.kick(0.05);
        if (strength >= 4) this._cheer = 1;
        const head = cls === 'straight' || cls === 'hook';
        if (strength >= 2 || counter) {
          // Schweiß (und bei sehr harten Kopftreffern Blut) spritzt weg, in Schlagrichtung
          const away = -def.facing;
          const k = Math.min(10, 3 + Math.round(strength * 1.2));
          // ein offener Cut blutet bei jedem Kopftreffer mehr
          const blood = head ? bloodDrops(strength, counter) + (def.cut > 0 ? 1 + Math.round(def.cut / 40) : 0) : 0;
          for (let i = 0; i < k + blood; i++) {
            const sp = 1.5 + Math.random() * 3.5;
            this.fx.drop(bx + away * 4, hy + Math.random() * 14, away * sp, -1.5 - Math.random() * 2.5, i >= k);
          }
        }
        // nur gestreift: klein und grau, damit man den Abstand lernt
        if (e.glancing && e.text === 'GESTREIFT') this.popup(e.text, def.x, FLOOR_Y + d.dy - 220 * d.s, 17, '#9e9e9e', 32, true);
        else if (e.text) this.popup(e.text, def.x, FLOOR_Y + d.dy - 230 * d.s, 26, '#ffeb3b', 50, true);
      }
      if (e.type === 'knockdown') this._cheer = 1;
      if (e.type === 'ko' && this.records) {
        this.recorder.mark();
        this.koLoser = e.side === undefined ? 1 : ((1 - e.side) as Side);
      }
      if (e.type === 'whiff' && e.text) {
        // über dem Verteidiger, in seiner Tiefe
        const d = depthOf(e.side === undefined ? 0 : this.match.fighters[1 - e.side].z);
        this.popup(e.text, e.x ?? VIEW_W / 2, FLOOR_Y + d.dy - 230 * d.s, 22, '#90caf9', 40, true);
      }
      if (e.type === 'winded' && e.text) {
        // Körpertreffer nimmt die Luft: orange über dem Getroffenen, über der Trefferzeile
        const d = depthOf(e.side === undefined ? 0 : this.match.fighters[1 - e.side].z);
        this.popup(e.text, e.x ?? VIEW_W / 2, FLOOR_Y + d.dy - 265 * d.s, 22, '#ffb74d', 50, true);
      }
      if ((e.type === 'slip' || e.type === 'shove' || e.type === 'carAlarm') && e.text) {
        // Ortsregeln: klein über dem Betroffenen
        const d = depthOf(e.side === undefined ? 0 : this.match.fighters[e.side].z);
        this.popup(e.text, e.x ?? VIEW_W / 2, FLOOR_Y + d.dy - 250 * d.s, 22, e.type === 'slip' ? '#80deea' : '#ffb74d', 50, true);
        if (e.type === 'carAlarm') this.alarmLeft = ALARM_FRAMES;
      }
      if (e.type === 'doctor' && m.phase === 'roundBreak') this.doctorRound = m.round;
      // in der Pause sagt es das Pausenbild, keine zweite große Einblendung
      if (BIG_EVENTS.has(e.type) && e.text && !(e.type === 'doctor' && m.phase === 'roundBreak')) {
        const good = e.side === 0;
        const neutral = e.side === undefined;
        this.popup(e.text, VIEW_W / 2, 280, e.type === 'tap' || e.type === 'knockdown' ? 64 : 44, neutral ? '#ffffff' : good ? '#a5d6a7' : '#ef9a9a', 80);
      }
    }
  }

  private popup(t: string, x: number, y: number, size: number, color: string, life: number, world = false): void {
    this.popups = this.popups.filter((p) => !(p.y === y && p.size >= 40 && size >= 40));
    this.popups.push({ text: t, x, y, size, color, life, max: life, world });
  }

  /** Bewegt Funken, Tropfen und Einblendungen um einen Tick weiter. */
  updateEffects(dt = 1): void {
    for (const p of this.popups) {
      p.life--;
      p.y -= 0.4;
    }
    this.popups = this.popups.filter((p) => p.life > 0);
    this.fx.step(dt);
    this.flashes.step(dt, 1);
    this._cheer *= Math.pow(0.9, dt);
  }

  /**
   * Die Welt: Halle (oder Szene), Schatten, Spuren, Kämpfer, Seile, Funken. Kampf und Wiederholung zeichnen damit;
   * `live` fügt Ringrichter und Blitzlichter hinzu, `tilt` kippt das Bild (Grad).
   */
  private drawWorld(ctx: CanvasRenderingContext2D, w: { view: View; figs: RenderFigure[]; looks: [FigureLook, FigureLook]; trails: Trails; fx: Fx; live: boolean; tilt: number; lying: boolean }): void {
    const m = this.match;
    const venue = m.config.venue ?? 'ring';
    if (w.tilt !== 0) {
      ctx.translate(VIEW_W / 2, VIEW_H / 2);
      ctx.rotate((w.tilt * Math.PI) / 180);
      ctx.translate(-VIEW_W / 2, -VIEW_H / 2);
    }
    this.camera.apply(ctx, w.view);
    if (this.setup.scene) this.setup.scene(ctx, m.tick + this.intro);
    else {
      drawArena(ctx, m.tick + this.intro, this.anim.hype, this.crowdFill, { view: visibleX(w.view), cheer: this._cheer, venue });
      if (w.live) this.flashes.draw(ctx);
      // Seile gibt es nur im Ring; sonst Gitter, Autos, Menge oder Bordwand
      if (venue === 'ring') this.ropes.drawBack(ctx);
      else drawVenueBack(ctx, venue, m.tick + this.intro, this.anim.hype, this.alarm);
    }
    w.fx.drawFloor(ctx);
    // hinter den Kämpfern: zuerst zeichnen
    const ref = this.referee;
    if (w.live && ref) withDepth(ctx, ref.x, REFEREE_Z, () => ref.draw(ctx));
    // Raumtiefe: hinten zuerst, jede Figur um ihren Fußpunkt versetzt und skaliert
    const figs = byDepth(w.figs);
    const xs = new Set<number>();
    for (const f of figs) {
      if (xs.has(f.side)) continue;
      xs.add(f.side);
      withDepth(ctx, f.ax, f.z ?? 0, () => {
        drawShadow(ctx, f.ax + f.pose.x * f.mirror, w.lying ? 70 : 38);
        // Schatten von den Lampen (nur in der Arena; Szenen haben eigenes Licht)
        if (!this.setup.scene) drawLampShadows(ctx, solvePose(f.pose, f.ax, f.ay, f.mirror));
      });
    }
    const trailed = new Set<number>();
    for (const f of figs) {
      const look: FigureLook = { ...w.looks[f.side], flash: f.flash, state: f.state };
      withDepth(ctx, f.ax, f.z ?? 0, () => {
        // Wischspur schneller Schläge hinter der Figur
        if (!trailed.has(f.side)) {
          trailed.add(f.side);
          drawTrails(ctx, w.trails, f.side, look);
        }
        drawTurned(ctx, f, () => drawFigure(ctx, solvePose(f.pose, f.ax, f.ay, f.mirror), look, f.part));
      });
    }
    if (!this.setup.scene) {
      if (venue === 'ring') this.ropes.drawFront(ctx);
      else drawVenueFront(ctx, venue, m.tick + this.intro);
    }
    w.fx.draw(ctx);
    ctx.globalAlpha = 1;
  }

  /** K.o.-Wiederholung: tief, nah und gekippt, mit Balken, entsättigt. */
  private drawReplay(ctx: CanvasRenderingContext2D): void {
    const r = this.replay!;
    const alpha = Math.min(1, ((r.t % 2) + renderAlpha()) / 2);
    const figs = r.history.at(alpha);
    // die Kamera hängt am Kopf des Getroffenen im Moment des K.o. und fährt langsam heran
    const anchor = r.frames[Math.min(REPLAY_BEFORE, r.frames.length - 1)];
    const v = replayView(anchor, r.t / REPLAY_TICKS, this.koLoser);
    const hw = VIEW_W / 2 / v.zoom;
    const hh = (VIEW_H / 2 - 70) / v.zoom;
    const view: View = {
      cx: Math.max(hw, Math.min(VIEW_W - hw, v.cx)),
      cy: Math.max(hh, Math.min(VIEW_H - hh, v.cy)),
      zoom: v.zoom,
    };
    const looks = r.frames[Math.min(r.shown, r.frames.length - 1)].looks;
    ctx.save();
    this.drawWorld(ctx, { view, figs, looks, trails: r.trails, fx: r.fx, live: false, tilt: v.tilt, lying: false });
    ctx.restore();
    ctx.fillStyle = 'rgba(30, 40, 55, 0.22)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, VIEW_W, 70);
    ctx.fillRect(0, VIEW_H - 70, VIEW_W, 70);
    if (Math.floor(r.t / 20) % 2 === 0) {
      ctx.fillStyle = '#e53935';
      ctx.beginPath();
      ctx.arc(48, 35, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    text(ctx, 'WIEDERHOLUNG', 68, 35, 30, '#ffffff', 'left');
    text(ctx, 'ENTER überspringen', VIEW_W - 24, VIEW_H - 35, 20, '#bdbdbd', 'right', UI);
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const m = this.match;
    if (this.replay) {
      this.drawReplay(ctx);
      return;
    }
    ctx.save();
    if (this.anim.shake > 0.5) ctx.translate((Math.random() - 0.5) * this.anim.shake, (Math.random() - 0.5) * this.anim.shake);
    // in der K.o.-Zeitlupe läuft ein Zwischenbild über drei Bildschirm-Ticks
    // im Trefferstopp das aktuelle Bild ohne Zwischenbild
    const alpha = this.frozen ? 1 : (this.slowPhase + renderAlpha()) / (this.slowTicks > 0 || this.slowPhase > 0 ? 3 : 1);
    const view = this.camera.at(alpha);
    this.drawWorld(ctx, {
      view, figs: this.history.at(alpha), looks: [this.lookOf(0), this.lookOf(1)], trails: this.trails, fx: this.fx,
      live: true, tilt: 0, lying: m.phase === 'ground' || m.phase === 'submission',
    });
    ctx.restore();
    this.flashes.drawGlow(ctx, VIEW_W, VIEW_H);

    this.hud.looks = [0, 1].map((i) => {
      const f = m.fighters[i];
      return { outfit: f.style.outfit, colors: f.colors, ...fightLook(f, m.round) };
    }) as [FigureLook, FigureLook];
    drawHud(ctx, m, this.hud, 0);
    for (const p of this.popups) {
      ctx.globalAlpha = Math.min(1, p.life / 15);
      const grow = 1 + Math.max(0, (p.life - p.max + 8) / 8) * 0.3;
      const at = p.world ? toScreen(view, p.x, p.y) : p;
      text(ctx, p.text, at.x, Math.max(130, at.y), p.size * grow, p.color);
    }
    ctx.globalAlpha = 1;
    const refLabel = this.referee?.label();
    if (refLabel && this.referee) {
      const rd = depthOf(REFEREE_Z);
      const at = toScreen(view, this.referee.x, FLOOR_Y + rd.dy - 220 * rd.s);
      text(ctx, refLabel, at.x, Math.max(130, at.y), refLabel === 'BOX!' ? 44 : 60, refLabel === 'BOX!' ? '#ffe082' : '#ffffff');
    }
    const hints = this.setup.versus ? [] : controlHints(m, 0);
    if (this.setup.versus) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(0, VIEW_H - 34, VIEW_W, 34);
      text(ctx, VERSUS_KEYS[0], 20, VIEW_H - 12, 15, '#90caf9', 'left', UI, false);
      text(ctx, VERSUS_KEYS[1], VIEW_W - 20, VIEW_H - 12, 15, '#ef9a9a', 'right', UI, false);
    }
    if (hints.length > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(0, VIEW_H - 34, VIEW_W, 34);
      drawControlHints(ctx, hints, VIEW_H - 17);
    }
    if (this.hall) drawShouts(ctx, this.hall.shouts);
    const call = this.promoter && this.intro > INTRO_TICKS ? promoterLine(INTRO_TICKS + PROMOTER_TICKS - this.intro, this.setup.callNames ?? this.setup.names) : null;
    if (call && !this.paused) {
      text(ctx, call.small, VIEW_W / 2, call.big ? 250 : 300, call.big ? 30 : 44, '#e0e0e0');
      if (call.big) {
        bigCall(ctx, call.big);
      }
      text(ctx, 'ENTER weiter', VIEW_W - 24, VIEW_H - 54, 18, '#bdbdbd', 'right', UI);
    } else if (this.intro > 0 && !this.paused) {
      const spar = this.mode === 'sparring';
      const label = this.intro > 45 ? (spar ? 'SPARRING' : 'RUNDE 1') : spar ? 'LOS!' : 'KÄMPFT!';
      text(ctx, label, VIEW_W / 2, 300, 90, this.intro > 45 ? '#ffffff' : '#e53935');
      text(ctx, `${this.setup.p1.name}  VS  ${this.setup.p2.name}`.toUpperCase(), VIEW_W / 2, 380, 30, '#bdbdbd');
      if (spar) text(ctx, 'Eine Runde · leichter Schaden · bei Gesundheit 0 bricht der Trainer ab', VIEW_W / 2, 424, 20, '#e0e0e0', 'center', UI);
    }
    if (m.phase === 'roundBreak') {
      text(ctx, `RUNDE ${m.round} VORBEI`, VIEW_W / 2, 300, 64, '#ffffff');
      text(ctx, `ECKE: ${cornerAdvice(m, 0)}`, VIEW_W / 2, 370, 26, '#ffe082', 'center', UI);
      if (this.doctorRound === m.round) text(ctx, 'DER RINGARZT SCHAUT SICH DEN CUT AN', VIEW_W / 2, 418, 24, '#ef9a9a', 'center', UI);
      // der Zettel des Trainers schiebt sich von rechts herein
      const k = Math.max(0, Math.min(1, (m.config.breakTicks - m.breakTicks) / 20));
      const slide = 1 - (1 - (1 - k) * (1 - k));
      const tally = m.rounds[Math.min(m.round, m.rounds.length) - 1].tally;
      drawTallySheet(ctx, 960 + slide * 340, 392, `Runde ${m.round}`, tally[0], tally[1]);
    }
    if (this.paused) {
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      text(ctx, 'PAUSE', VIEW_W / 2, 300, 80, '#ffffff');
      const quit = this.mode === 'quick' ? 'zur Auswahl' : this.mode === 'underground' ? 'zurück in die Stadt' : 'abbrechen (ohne Fortschritt)';
      text(ctx, `ESC / ZURÜCK weiter   ·   Q / ENTER / OK ${quit}`, VIEW_W / 2, 380, 24, '#bdbdbd', 'center', UI);
    }
  }

  private history = new FigureHistory();
  /** Die zuletzt berechneten Figuren (in der Pause wiederverwendet). */
  private lastFigs: RenderFigure[] | null = null;
  /** Folgt den Kämpfern und zoomt heran (nur die Welt, nicht Anzeige und Einblendungen). */
  readonly camera = new Camera();
  /** Ringseile (nur in der Arena), schwingen, wenn jemand hineindrückt. */
  readonly ropes = new Ropes();

  /** Nach jedem Tick aufgerufen, damit draw() die aktuellen Figuren hat (gezeichnet als Zwischenbild). */
  captureFigures(): void {
    const m = this.match;
    // Zeitlupe: zwischen zwei Animationsschritten bleibt alles stehen (gemischt wird beim Zeichnen)
    if (this.slowPhase !== 0) return;
    // Trefferstopp: kein neuer Schritt, Kamera und Seile stehen
    if (this.frozen) return;
    // ein neuer Schritt, wenn das Spiel weiterlief oder (nach Kampfende) die Animation weiterläuft
    const advanced = m.tick !== this.lastSimTick || (!!m.result && !this.paused);
    this.lastSimTick = m.tick;
    if (advanced) this.frame++;
    // in der Pause steht das Bild: auch eine fallende Figur bleibt, wo sie ist
    const figs = this.paused && this.lastFigs ? this.lastFigs : this.anim.update(m);
    this.lastFigs = figs;
    this.history.push(figs, this.frame);
    if (advanced) {
      const seen = new Set<number>();
      for (const f of figs) {
        if (seen.has(f.side)) continue;
        seen.add(f.side);
        this.trails.push(f.side, solvePose(f.pose, f.ax, f.ay, f.mirror));
      }
      if (this.records) this.recorder.record(figs, [this.lookOf(0), this.lookOf(1)]);
    }
    if (advanced) this.referee?.update(m);
    if (advanced && this.alarmLeft > 0) this.alarmLeft--;
    if (advanced) this.ropes.update([m.fighters[0].x, m.fighters[1].x], [0, 1].map((i) => m.knockdown?.downed === i));
    this.camera.update(m, this.frame);
  }
}

// ---------------------------------------------------------------- Ergebnis
/** Wie die Richter sich einig waren, aus dem Anfang der Begründung. */
function verdictKind(detail: string): string {
  const d = detail.toLowerCase();
  return d.startsWith('einstimmig') ? 'EINSTIMMIG' : d.startsWith('geteil') ? 'GETEILT' : 'MEHRHEIT';
}

/** Zeilen des Ergebnisses: Art (und Begründung), bei Punktentscheidungen darunter die drei Zettel. */
export function resultLines(r: MatchResult): string[] {
  if (!r.cards) return [`${r.method}${r.detail ? ' – ' + r.detail : ''}`];
  const head = r.method === 'Entscheidung' ? 'PUNKTENTSCHEIDUNG' : 'PUNKTGLEICH';
  const cards = r.cards.map(([a, b], i) => `${JUDGES[i].name} ${a}:${b}`).join('  ·  ');
  return [`${head} – ${verdictKind(r.detail)}`, cards];
}

export class ResultScreen implements Screen {
  readonly name = 'result';
  private t = 0;
  constructor(private fight: FightScreen) {}

  tick(input: KeyboardInput): Screen | null {
    this.t++;
    const keys = input.consumeKeys();
    input.sample();
    this.fight.captureFigures();
    if (this.t > 30 && (keys.has('Enter') || keys.has('Space'))) return this.fight.setup.onEnd(this.fight.match);
    if (this.t > 30 && keys.has('KeyR') && !NO_REMATCH.includes(this.fight.mode)) return this.fight.rematch();
    return null;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    this.fight.draw(ctx);
    const r = this.fight.match.result!;
    const a = Math.min(1, this.t / 30);
    ctx.fillStyle = `rgba(0,0,0,${0.65 * a})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.globalAlpha = a;
    const vs = !!this.fight.setup.versus;
    const title = r.winner === null ? 'UNENTSCHIEDEN' : vs ? `SPIELER ${r.winner + 1} GEWINNT` : r.winner === 0 ? 'SIEG!' : 'NIEDERLAGE';
    const color = r.winner === null ? '#ffffff' : vs ? (r.winner === 0 ? '#90caf9' : '#ef9a9a') : r.winner === 0 ? '#66bb6a' : '#e53935';
    text(ctx, title, VIEW_W / 2, 220, 100, color);
    const lines = resultLines(r);
    text(ctx, lines[0], VIEW_W / 2, 310, 34, '#ffffff');
    const s = Math.floor(r.timeTicks / 60);
    text(ctx, `Runde ${r.round}, ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, VIEW_W / 2, 356, 24, '#bdbdbd', 'center', UI);
    // die drei Zettel der Punktrichter
    if (lines[1]) text(ctx, lines[1], VIEW_W / 2, 410, 22, '#e0e0e0', 'center', UI, false);
    // der Zettel des Trainers über den ganzen Kampf
    const m = this.fight.match;
    const you = fightTally(m, 0);
    const opp = fightTally(m, 1);
    drawTallySheet(ctx, 975, 170, 'Gesamt', you, opp, tallyNote(you, opp));
    const mode = this.fight.mode;
    const next = mode === 'underground' ? 'ENTER zurück in die Stadt' : NO_REMATCH.includes(mode) || mode === 'challenge' ? 'ENTER weiter' : 'ENTER neue Auswahl';
    text(ctx, NO_REMATCH.includes(mode) ? next : `${next}   ·   R Revanche`, VIEW_W / 2, 560, 26, '#ffffff', 'center', FONT);
    ctx.globalAlpha = 1;
  }
}

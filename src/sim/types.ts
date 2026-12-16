import type { VenueId } from './venue';
import type { Tally } from './tally';
import type { Rng } from '../core/rng';

export type Side = 0 | 1;
export type Dir = 1 | -1;

/** Stile mit Gym in der Stadt. */
export type GymStyleId = 'boxing' | 'kickboxing' | 'muaythai' | 'wrestling' | 'judo' | 'bjj' | 'karate';
/** Alle Kampfstile (die vier letzten nur im Schnellkampf und Underground). */
export type StyleId = GymStyleId | 'capoeira' | 'taekwondo' | 'sambo' | 'kungfu';

export interface StyleStats {
  power: number;
  speed: number;
  footwork: number;
  headMovement: number;
  clinch: number;
  takedown: number;
  tdDefense: number;
  throws: number;
  groundOffense: number;
  groundDefense: number;
  submissions: number;
  cardio: number;
}

export type StrikeKind = 'punch' | 'kick' | 'knee' | 'elbow';
export type StrikeHeight = 'high' | 'mid' | 'low';

export interface MoveDef {
  id: string;
  name: string;
  kind: StrikeKind;
  height: StrikeHeight;
  startup: number;
  active: number;
  recovery: number;
  /** Abstand Körpermitte zu Körpermitte, bis zu dem der Treffer landet. */
  reach: number;
  damage: number;
  daze: number;
  stamina: number;
  hitstun: number;
  blockstun: number;
  /** Vorwärtsbewegung während des Startups (px). */
  lunge: number;
  /** Wegstoßen des Gegners bei Treffer (px). */
  push?: number;
  anim: string;
  /** Bogenschlag (Haken, Roundhouse …): trifft auch neben der Blicklinie. */
  arc?: boolean;
  /** Drehtritt: beim Ausholen dreht man dem Gegner den Rücken zu (Treffer dann härter). */
  spin?: boolean;
}

export type GroundPosition = 'closedGuard' | 'halfGuard' | 'sideControl' | 'mount' | 'backControl';
export type SubmissionId = 'armbar' | 'armbarGuard' | 'triangle' | 'kimura' | 'kimuraHalf' | 'rnc';
/** Submission als lernbare Technik (Armbar aus Mount und Guard ist dieselbe Technik). */
export type SubFamily = 'armbar' | 'triangle' | 'kimura' | 'rnc';

export interface TakedownDef {
  id: string;
  name: string;
  kind: 'shoot' | 'takedown' | 'throw';
  startup: number;
  range: number;
  lunge: number;
  damage: number;
  stamina: number;
  result: { position: GroundPosition; attackerTop: boolean };
  anim: string;
}

export type TopGarment = 'rashguard' | 'compression' | 'tee' | 'singlet';
export type BottomGarment = 'shorts' | 'longPants' | 'spats' | 'singlet';

export interface Outfit {
  top: TopGarment;
  topColor: string;
  accent: string;
  bottom: BottomGarment;
  bottomColor: string;
  armbands?: boolean;
  belt?: boolean;
  /** Bandagen um Handgelenk und Knöchel (Schlagstile). */
  wraps?: boolean;
  skin: string;
  hair: string;
  /** Muskeln 0–100: macht Arme, Beine und Schultern breiter. */
  muscle?: number;
  /** Kämpferin: andere Körperform, Pferdeschwanz. */
  body?: 'f';
  /** Körperbau aus der Gewichtsklasse: schmal (−0.7) bis breit (1). */
  build?: number;
}

export interface Colors {
  topColor: string;
  bottomColor: string;
  accent: string;
}

export interface AiProfile {
  /** Wunschabstand im Stand (px). */
  preferredRange: number;
  aggression: number;
  grappleBias: number;
  groundStrikeBias: number;
  subBias: number;
  standUpBias: number;
}

/** Moves nach Taste: J, K, L, ↓+K, ↓+L, im Clinch J/K/L. */
export interface MoveSet {
  j: MoveDef;
  k: MoveDef;
  l: MoveDef | null;
  downK: MoveDef | null;
  downL: MoveDef | null;
  clinchJ: MoveDef;
  clinchK: MoveDef;
  clinchL: MoveDef;
}

export interface StyleDef {
  id: StyleId;
  name: string;
  description: string;
  stats: StyleStats;
  moves: MoveSet;
  grappling: { shoot: TakedownDef; clinchTakedown: TakedownDef; canPullGuard: boolean };
  /** Submissions, die dieser Kämpfer ansetzen kann. */
  submissions: SubFamily[];
  stance: string;
  outfit: Outfit;
  altColors: Colors;
  ai: AiProfile;
  /** Muskeln 0–100 aus dem Fitnessstudio (nur der Spieler). */
  muscle?: number;
  /** Ausgezehrt vom Gewichtmachen 0..1 (nur Karrierekampf): weniger Luft, schwächeres Kinn. */
  drained?: number;
  /** Gewichtsvorteil auf die Schlagkraft (Karriere −0.06..0.06, Gewichtsklassen −0.15..0.15). */
  weightEdge?: number;
  /** Gewichtsklasse in kg (Schnellkampf, Spielmodi): Tempo und Luft; ohne Angabe wie 75. */
  weightKg?: number;
  /** Karriere: Rest einer Gehirnerschütterung 0..1 (Treffer betäuben mehr). */
  concussion?: number;
  /** Karriere: Rest einer Arm-Verletzung 0..1 (weniger Schlagkraft). */
  armHurt?: number;
}

export type GrappleKind = 'shoot' | 'clinchEntry' | 'clinchTakedown' | 'pullGuard';

export type FighterAction =
  | { kind: 'idle' }
  | { kind: 'walk'; dir: Dir }
  | { kind: 'strike'; move: MoveDef; frame: number; startup: number; total: number; connected: boolean }
  | { kind: 'block' }
  | { kind: 'duck' }
  | { kind: 'hitstun'; frames: number; heavy: boolean }
  | { kind: 'blockstun'; frames: number }
  | { kind: 'grapple'; grapple: GrappleKind; td: TakedownDef | null; frame: number; startup: number }
  | { kind: 'stumble'; frames: number }
  /** Aus den Seilen herausdrehen (danach auf der anderen Seite des Gegners). */
  | { kind: 'pivot'; frame: number; total: number }
  /** Auslage wechseln. */
  | { kind: 'switch'; frame: number; total: number }
  /** Angetäuschte Führhand: kein Schaden, öffnet einen Gegner, der darauf reagiert. */
  | { kind: 'feint'; frame: number; total: number }
  /** Seitschritt in die Tiefe: +1 nach hinten, −1 nach vorn. */
  | { kind: 'sidestep'; dir: 1 | -1; frame: number; total: number }
  | { kind: 'down' }
  | { kind: 'ground' };

export interface Fighter {
  side: Side;
  style: StyleDef;
  colors: Colors;
  x: number;
  /** Tiefe im Ring (px): + hinten, − vorn. */
  z: number;
  /** Die Tiefe, auf die der Kämpfer schaut (dreht sich auf den Gegner ein). */
  aim: number;
  facing: Dir;
  health: number;
  daze: number;
  stamina: number;
  knockdowns: number;
  action: FighterAction;
  actionTicks: number;
  /** Tick, an dem zuletzt die Leertaste gedrückt wurde (für Sprawl). */
  blockPressedAt: number;
  /** Anti-Mashing-Sperre für Bodenabwehr (Ticks). */
  defendLockout: number;
  /** Ticks, die ↓ schon gehalten wird (Ducken braucht Anlaufzeit). */
  duckTicks: number;
  /** Ticks, die vom Gegner weg gedrückt wird (Clinch lösen). */
  awayTicks: number;
  /** 0..100: Beinschaden aus Lowkicks (langsamer, hinkt, Bein knickt weg). */
  leg: number;
  /** 0..100: Körperschaden (weniger Ausdauer, Lebertreffer). */
  body: number;
  /** 0..100: Schwellung im Gesicht (stärker benommen). */
  swell: number;
  /** Rechts- oder Linksauslage. */
  stance: 'ortho' | 'south';
  /** Bis zu diesem Tick ist die Deckung nach einer Finte offen (−1: nie). */
  openUntil: number;
  /** Tick, an dem ein Lebertreffer umwirft (−1: keiner). */
  liverAt: number;
  /** Cut über dem Auge, 0 = keiner, 100 = der Ringarzt bricht ab. */
  cut: number;
  /** 0..100: schwere Arme vom Schlagen und Blocken. */
  arms: number;
  /** Ticks, die nach einem Körpertreffer noch die Luft wegbleibt. */
  winded: number;
}

export type Phase = 'distance' | 'clinch' | 'ground' | 'submission' | 'knockdown' | 'roundBreak' | 'over';

export interface ClinchState {
  ticks: number;
  idleTicks: number;
  anchorX: number;
  /** Griffkampf: −100..100, plus = Seite 0 hat die Innenposition. */
  control: number;
  /** Ticks, bis jede Seite wieder pummeln kann. */
  pummelCd: [number, number];
  /** Tick des letzten Pummelns je Seite (−1: nie), fürs Bild. */
  pummelAt: [number, number];
  /** Hat die Innenposition schon einen Punkt gebracht? Erst wenn der Gegner die Kontrolle zur Mitte zurückdrückt, zählt sie wieder. */
  insideScored: [boolean, boolean];
}

export type GroundActionKind = 'advance' | 'sweep' | 'escape' | 'standup' | 'submission';
export type SideKey = 'left' | 'right';

export interface PendingAction {
  by: Side;
  kind: GroundActionKind;
  sub?: SubmissionId;
  /** Richtung der Bewegung, nur fürs Bild. */
  dirKey: SideKey;
  frame: number;
  window: number;
  /** Abwehr des Gegners: in der Zone gedrückt ('ok'), zu früh ('early') oder noch nicht. */
  defense: 'ok' | 'early' | null;
}

export interface GroundStrike {
  by: Side;
  heavy: boolean;
  frame: number;
  startup: number;
}

export interface GroundState {
  position: GroundPosition;
  top: Side;
  anchorX: number;
  /** Blickrichtung des oberen Kämpfers. */
  dir: Dir;
  pending: PendingAction | null;
  strike: GroundStrike | null;
  cooldown: [number, number];
  idleTicks: number;
  changedAt: number;
  /** Gewicht: −100..100, plus = oben hat Druck, minus = unten hat Raum. */
  weight: number;
}

export interface SubmissionState {
  id: SubmissionId;
  attacker: Side;
  progress: number;
  ticks: number;
  lastPress: [number, number];
  /** Urteil über den letzten Druck je Seite (null: erster Druck in diesem Griff). */
  lastQuality: [PressQuality | null, PressQuality | null];
}

/** Wie gut ein Druck im Submission-Kampf im Takt lag. */
export type PressQuality = 'good' | 'fast' | 'slow';

export interface KnockdownState {
  downed: Side;
  ticks: number;
}

export type ResultMethod = 'KO' | 'TKO' | 'Submission' | 'Entscheidung' | 'Unentschieden';

export interface MatchResult {
  winner: Side | null;
  method: ResultMethod;
  /** Summen der drei Punktrichter (nur bei Entscheidung oder Unentschieden nach Zeit). */
  cards?: [number, number][];
  round: number;
  timeTicks: number;
  detail: string;
}

export type MatchEventType =
  | 'hit' | 'block' | 'whiff' | 'counter'
  | 'clinch' | 'breakClinch' | 'refBreak'
  | 'takedown' | 'throw' | 'sprawl' | 'pullGuard'
  | 'knockdown' | 'followDown' | 'getUp'
  | 'groundAction' | 'defended' | 'position' | 'sweep' | 'escape' | 'standup' | 'refStandup' | 'groundHit'
  | 'subStart' | 'tap' | 'subEscape'
  | 'legBuckle' | 'liverShot' | 'feinted' | 'pivot' | 'stanceSwitch' | 'sidestep' | 'cut' | 'doctor' | 'inside' | 'winded'
  | 'slip' | 'shove' | 'carAlarm'
  | 'roundEnd' | 'roundStart' | 'ko' | 'tko' | 'decision';

export interface MatchEvent {
  type: MatchEventType;
  side?: Side;
  text?: string;
  x?: number;
  strength?: number;
  /** Schlagart bei Treffern und Blocks (für den Ton). */
  strike?: StrikeKind;
  /** Treffer nur mit der Spitze (gestreift). */
  glancing?: boolean;
}

export interface MatchConfig {
  rounds: number;
  roundTicks: number;
  breakTicks: number;
  /** Faktor auf jeden Gesundheitsschaden (Sparring: 0.5). */
  damageScale: number;
  /** Schauplatz; ohne Angabe der Ring. */
  venue?: VenueId;
}

export type PointKind = 'strike' | 'grapple' | 'knockdown';

export interface RoundStats {
  strike: [number, number];
  grapple: [number, number];
  /** Wie oft jede Seite in dieser Runde am Boden war. */
  knockdowns: [number, number];
  /** Saubere Treffer im Stand je Schlag-ID: landed[seite][id]. */
  landed: [Record<string, number>, Record<string, number>];
  /** Strichliste des Trainers je Seite. */
  tally: [Tally, Tally];
}

export interface Match {
  tick: number;
  round: number;
  roundTicks: number;
  phase: Phase;
  fighters: [Fighter, Fighter];
  clinch: ClinchState | null;
  ground: GroundState | null;
  submission: SubmissionState | null;
  knockdown: KnockdownState | null;
  breakTicks: number;
  /** Punkte pro Runde: score[runde][seite]. */
  score: [number, number][];
  /** Punkte je Runde nach Art, für die Punktrichter. */
  rounds: RoundStats[];
  /** Wertung der drei Punktrichter: cards[richter][runde] = [10, 9] usw. */
  cards: [number, number][][];
  result: MatchResult | null;
  events: MatchEvent[];
  rng: Rng;
  config: MatchConfig;
  /** Abklingzeiten der Ortsregeln (Schubsen je Seite, Autoalarm), in Ticks des Kampfes. */
  venueClock?: { shove: [number, number]; alarm: number };
}

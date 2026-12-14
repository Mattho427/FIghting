import { ROSTER } from './roster';

/** ID des eigenen Kämpfers in der Rangliste. */
export const PLAYER = 'du';
export const WEEKDAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
/** Samstag ist Kampfabend. */
export const FIGHT_DAY = 5;

/** Ergebnis des Wiegens am Freitagabend. */
export interface WeighIn {
  /** Was die Waage zeigte (kg): du und der Gegner. */
  me: number;
  opp: number;
  limit: number;
  /** Ausgezehrt 0..1 (zu viel Wasser abgekocht). */
  drained: number;
  oppDrained: number;
  /** Zu schwer um (kg, ≥ 0 beim Gegner; bei dir auch negativ). */
  over: number;
  oppOver: number;
  /** gemacht · Vorteil für den Gegner · Gegner sagt ab. */
  verdict: 'made' | 'penalty' | 'off';
}

export interface Offer {
  opponent: string;
  mainEvent: boolean;
  /** Du bist Außenseiter (der Gegner ist stärker). */
  underdog: boolean;
  rival: boolean;
  rematch: boolean;
  /** Gewichtslimit des Veranstalters (kg). */
  limit: number;
  /** Gewogen am Freitag (fehlt: noch nicht gewogen). */
  weighIn?: WeighIn;
  /** Der Kampf hat schon begonnen (wird beim Start gespeichert); endet er nie, zählt er als Aufgabe. */
  started?: boolean;
  /** Spritze vom Doc für diesen Kampf. */
  numbed?: boolean;
}

export type InjuryKind = 'cut' | 'ribs' | 'leg' | 'head' | 'arm';
export const INJURY_KINDS: InjuryKind[] = ['cut', 'ribs', 'leg', 'head', 'arm'];

/** Eine Verletzung: Schwere 0..1, seit Tag `since`, verheilt am Tag `heal`. */
export interface Injury {
  kind: InjuryKind;
  sev: number;
  since: number;
  heal: number;
}

export interface CareerState {
  seed: number;
  /** Tag 0 = Montag der ersten Woche. */
  day: number;
  energy: number;
  /** Obergrenzen der Energie nach den nächsten Nächten (Erholung nach Kämpfen). */
  recovery: number[];
  fame: number;
  respect: number;
  /** 13 IDs, Index 0 = Platz 1 (Champion); enthält PLAYER. */
  ladder: string[];
  offers: Offer[];
  offersWeek: number;
  booked: Offer | null;
  /** Letzte Woche, deren Kampfabend schon ausgewertet ist. */
  nightDoneWeek: number;
  /** Letzte Woche mit eigenem Kampf (−1 = noch nie). */
  lastFightWeek: number;
  record: { wins: number; losses: number; draws: number };
  met: Record<string, { wins: number; losses: number }>;
  /** Revanche-Sperren: frühestens ab untilDay und nach 3 Einheiten. */
  blocks: Record<string, { untilDay: number; units: number }>;
  news: string[];
  /** Der Tag ist noch frisch (gerade aufgewacht): noch nicht trainiert, nicht gekämpft. */
  fresh: boolean;
  /** Gewicht ohne Wasserverlust (kg). */
  weight: number;
  /** Ausgeschwitztes Wasser (kg, 0..5). */
  water: number;
  /** Knapp essen (abnehmen, morgens weniger Energie). */
  diet: boolean;
  /** Tag des letzten Wiegens (−1: nie); in der Nacht danach trinkt man alles zurück. */
  weighedDay: number;
  /** Offene Verletzungen (höchstens eine je Art). */
  injuries: Injury[];
}

export function createCareer(seed: number): CareerState {
  return {
    seed: seed >>> 0 || 1, day: 0, energy: 100, recovery: [], fame: 0, respect: 0,
    ladder: [...ROSTER].sort((a, b) => a.startPlace - b.startPlace).map((o) => o.id).concat(PLAYER),
    offers: [], offersWeek: -1, booked: null, nightDoneWeek: -1, lastFightWeek: -1,
    record: { wins: 0, losses: 0, draws: 0 }, met: {}, blocks: {}, news: [], fresh: true,
    weight: 75, water: 0, diet: false, weighedDay: -1, injuries: [],
  };
}

export const weekOf = (c: CareerState): number => Math.floor(c.day / 7);
export const weekdayOf = (c: CareerState): number => c.day % 7;

/** Platz (1-basiert) eines Kämpfers in der Rangliste. */
export function placeOf(c: CareerState, id: string): number {
  return c.ladder.indexOf(id) + 1;
}

/** Fester Zahlen-Samen aus einem Text (FNV-1a). */
export function hashSeed(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0 || 1;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, lo: number, hi: number, d: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : d;
/** Kilogramm mit zwei Nachkommastellen; ungültig → d. */
const kg = (v: unknown, d: number): number =>
  typeof v === 'number' && Number.isFinite(v) && v >= 40 && v <= 150 ? Math.round(v * 100) / 100 : d;
const known = (id: unknown): id is string => typeof id === 'string' && ROSTER.some((o) => o.id === id);

function repairInjuries(v: unknown): Injury[] {
  if (!Array.isArray(v)) return [];
  const out: Injury[] = [];
  for (const x of v) {
    if (!isObj(x) || !INJURY_KINDS.includes(x.kind as InjuryKind) || out.some((i) => i.kind === x.kind)) continue;
    if (![x.sev, x.since, x.heal].every((n) => typeof n === 'number' && Number.isFinite(n))) continue;
    out.push({ kind: x.kind as InjuryKind, sev: Math.max(0, Math.min(1, x.sev as number)), since: num(x.since, 0, 1e6, 0), heal: num(x.heal, 0, 1e6, 0) });
  }
  return out;
}

const VERDICTS: WeighIn['verdict'][] = ['made', 'penalty', 'off'];

function repairWeighIn(v: unknown): WeighIn | null {
  if (!isObj(v) || !VERDICTS.includes(v.verdict as WeighIn['verdict'])) return null;
  const f = (x: unknown, lo: number, hi: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : 0);
  return {
    me: f(v.me, 0, 200), opp: f(v.opp, 0, 200), limit: f(v.limit, 0, 200), drained: f(v.drained, 0, 1), oppDrained: f(v.oppDrained, 0, 1),
    over: f(v.over, -100, 100), oppOver: f(v.oppOver, 0, 100), verdict: v.verdict as WeighIn['verdict'],
  };
}

function repairOffer(v: unknown): Offer | null {
  if (!isObj(v) || !known(v.opponent)) return null;
  return { opponent: v.opponent, mainEvent: v.mainEvent === true, underdog: v.underdog === true, rival: v.rival === true, rematch: v.rematch === true,
    limit: kg(v.limit, 0),
    ...(repairWeighIn(v.weighIn) ? { weighIn: repairWeighIn(v.weighIn)! } : {}),
    ...(v.started === true ? { started: true } : {}),
    ...(v.numbed === true ? { numbed: true } : {}) };
}

/** Macht aus gespeicherten (evtl. kaputten) Karriere-Daten einen gültigen Stand; fehlt alles, eine frische Karriere. */
export function repairCareer(raw: unknown, seed: number): CareerState {
  const c = createCareer(seed);
  if (!isObj(raw)) return c;
  c.seed = num(raw.seed, 1, 0xffffffff, c.seed);
  c.day = num(raw.day, 0, 1e6, 0);
  c.energy = num(raw.energy, 0, 100, 100);
  c.fame = num(raw.fame, 0, 100, 0);
  c.respect = num(raw.respect, 0, 100, 0);
  if (Array.isArray(raw.recovery)) c.recovery = raw.recovery.filter((v) => typeof v === 'number' && Number.isFinite(v)).map((v) => num(v, 0, 100, 100)).slice(0, 2);
  if (Array.isArray(raw.ladder)) {
    const seen: string[] = [];
    for (const id of raw.ladder) if ((known(id) || id === PLAYER) && !seen.includes(id as string)) seen.push(id as string);
    for (const id of c.ladder) if (id !== PLAYER && !seen.includes(id)) seen.push(id);
    if (!seen.includes(PLAYER)) seen.push(PLAYER);
    c.ladder = seen;
  }
  if (Array.isArray(raw.offers)) c.offers = raw.offers.map(repairOffer).filter((o): o is Offer => !!o).slice(0, 2);
  c.booked = repairOffer(raw.booked);
  c.offersWeek = num(raw.offersWeek, -1, 1e6, -1);
  c.nightDoneWeek = num(raw.nightDoneWeek, -1, 1e6, -1);
  c.lastFightWeek = num(raw.lastFightWeek, -1, 1e6, -1);
  if (isObj(raw.record)) {
    c.record = { wins: num(raw.record.wins, 0, 1e6, 0), losses: num(raw.record.losses, 0, 1e6, 0), draws: num(raw.record.draws, 0, 1e6, 0) };
  }
  if (isObj(raw.met)) {
    for (const [id, v] of Object.entries(raw.met)) {
      if (known(id) && isObj(v)) c.met[id] = { wins: num(v.wins, 0, 1e6, 0), losses: num(v.losses, 0, 1e6, 0) };
    }
  }
  if (isObj(raw.blocks)) {
    for (const [id, v] of Object.entries(raw.blocks)) {
      if (known(id) && isObj(v)) c.blocks[id] = { untilDay: num(v.untilDay, 0, 1e6, 0), units: num(v.units, 0, 1e6, 0) };
    }
  }
  c.fresh = raw.fresh !== false;
  // fehlt das Gewicht, ergänzt repairWeight es aus dem Profil (Muskeln)
  c.weight = kg(raw.weight, 0);
  c.water = typeof raw.water === 'number' && Number.isFinite(raw.water) ? Math.max(0, Math.min(5, Math.round(raw.water * 100) / 100)) : 0;
  c.diet = raw.diet === true;
  c.weighedDay = num(raw.weighedDay, -1, 1e6, -1);
  c.injuries = repairInjuries(raw.injuries);
  if (Array.isArray(raw.news)) c.news = raw.news.filter((s): s is string => typeof s === 'string').slice(0, 12);
  return c;
}

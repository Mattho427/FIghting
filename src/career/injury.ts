import type { CareerState, Injury, InjuryKind } from './state';
import type { FightOutcome } from './night';

/** Lange Namen (Doc, Morgenmeldung beim Verheilen). */
export const INJURY_NAMES: Record<InjuryKind, string> = {
  cut: 'Cut über dem Auge', ribs: 'Rippen', leg: 'Bein', head: 'Gehirnerschütterung', arm: 'Ellbogen und Schulter',
};
/** Kurze Namen (Zeilen). */
export const INJURY_SHORT: Record<InjuryKind, string> = { cut: 'Cut', ribs: 'Rippen', leg: 'Bein', head: 'Kopf', arm: 'Arm' };
/** Morgenmeldung, wenn es verheilt ist. */
export const HEALED: Record<InjuryKind, string> = {
  cut: 'Der Cut über dem Auge ist verheilt.', ribs: 'Die Rippen sind verheilt.', leg: 'Das Bein ist verheilt.',
  head: 'Die Gehirnerschütterung ist verheilt – der Kopf ist wieder klar.', arm: 'Ellbogen und Schulter sind verheilt.',
};
/** Heiltage bei voller Schwere. */
export const HEAL_DAYS: Record<InjuryKind, number> = { cut: 14, ribs: 21, leg: 14, head: 28, arm: 21 };
/** Diese Verletzungen betäubt die Spritze des Docs. */
export const NUMBABLE: InjuryKind[] = ['ribs', 'leg', 'arm'];
/** Die Spritze: so viel wirkt im Kampf noch; so schlimm wird es danach. */
export const NUMB_LEFT = 0.3;
const NUMB_HARM = 0.25;
const MIN_DAYS = 2;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Was am Tag `day` von der Verletzung noch übrig ist (0..sev). */
export function residual(i: Injury, day: number): number {
  if (day >= i.heal) return 0;
  return i.sev * Math.max(0, Math.min(1, (i.heal - day) / Math.max(1, i.heal - i.since)));
}

/** Volle Tage bis zum Verheilen. */
export function daysLeft(i: Injury, day: number): number {
  return Math.max(0, i.heal - day);
}

/** Verletzt (oder wieder verletzt) mit Schwere s, ab heute. */
export function injure(c: CareerState, kind: InjuryKind, s: number): void {
  const old = c.injuries.find((i) => i.kind === kind);
  const r0 = old ? residual(old, c.day) : 0;
  const sev = clamp01(Math.max(r0, s) + 0.5 * Math.min(r0, s));
  const inj: Injury = { kind, sev, since: c.day, heal: c.day + Math.max(MIN_DAYS, Math.ceil(HEAL_DAYS[kind] * sev - 1e-9)) };
  if (old) Object.assign(old, inj);
  else c.injuries.push(inj);
}

/** Verletzungen aus dem Endzustand deines Kämpfers; liefert die neuen oder schlimmeren Arten. */
export function injuriesFromFight(c: CareerState, o: FightOutcome): InjuryKind[] {
  const w = o.wear;
  if (!w) return [];
  const got: [InjuryKind, number][] = [];
  if (w.cut >= 20) got.push(['cut', w.cut / 100]);
  if (w.body >= 40) got.push(['ribs', (w.body - 30) / 70]);
  if (w.leg >= 40) got.push(['leg', (w.leg - 30) / 70]);
  const lost = o.winner === 'opponent';
  if (lost && (o.method === 'KO' || o.method === 'TKO')) got.push(['head', 0.6 + 0.15 * Math.max(0, w.knockdowns - 1)]);
  else if (w.knockdowns >= 2) got.push(['head', 0.3]);
  if (lost && o.method === 'Submission' && w.sub && /^(armbar|kimura)/.test(w.sub)) got.push(['arm', 0.6]);
  for (const [k, s] of got) injure(c, k, clamp01(s));
  return got.map(([k]) => k);
}

/** Nachts: Verheiltes entfernen (nach dem Tageswechsel). */
export function healNight(c: CareerState): InjuryKind[] {
  const healed = c.injuries.filter((i) => c.day >= i.heal).map((i) => i.kind);
  c.injuries = c.injuries.filter((i) => c.day < i.heal);
  return healed;
}

/** Sparring oder Trainingskampf verletzt: alles heilt einen Tag später. */
export function hardTraining(c: CareerState): void {
  for (const i of c.injuries) if (i.heal > c.day) i.heal += 1;
}

/** Der Rat des Docs: so viele Tage nichts Hartes (0: gesund). */
export function adviceDays(c: CareerState): number {
  return c.injuries.reduce((m, i) => Math.max(m, daysLeft(i, c.day)), 0);
}

const dayWord = (n: number) => (n === 1 ? '1 Tag' : `${n} Tage`);

/** „Verletzt: Cut (noch 6 Tage) · Rippen (noch 10 Tage)“ oder ''. */
export function injuryLine(c: CareerState): string {
  const open = c.injuries.filter((i) => daysLeft(i, c.day) > 0);
  if (!open.length) return '';
  return `Verletzt: ${open.map((i) => `${INJURY_SHORT[i.kind]} (noch ${dayWord(daysLeft(i, c.day))})`).join(' · ')}`;
}

/** Kann der Doc vor dem gebuchten Kampf eine Spritze geben? */
export function canNumb(c: CareerState): boolean {
  return !!c.booked && !c.booked.numbed && c.injuries.some((i) => NUMBABLE.includes(i.kind) && residual(i, c.day) > 0);
}

export function numb(c: CareerState): void {
  if (canNumb(c)) c.booked!.numbed = true;
}

/** Nach dem Kampf mit Spritze: jede betäubte Verletzung wird schlimmer. */
export function afterNumbed(c: CareerState): InjuryKind[] {
  if (!c.booked?.numbed) return [];
  const hit = c.injuries.filter((i) => NUMBABLE.includes(i.kind) && residual(i, c.day) > 0).map((i) => i.kind);
  for (const k of hit) injure(c, k, NUMB_HARM);
  return hit;
}

export { dayWord };

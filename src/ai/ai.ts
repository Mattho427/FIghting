import { emptyButtons, makeIntent, type Buttons, type Intent } from '../core/input';
import { random, type Rng } from '../core/rng';
import { GRAB_RANGE } from '../sim/constants';
import { POSITIONS, advantageOf, availableSub, defenseZoneStart } from '../sim/ground';
import { INSIDE, controlOf } from '../sim/grapple';
import { atRopes, duckFrames } from '../sim/standup';
import { venueOf } from '../sim/venue';
import { RING_DEPTH, lineFor, offLine, planeDist } from '../sim/depth';
import type { Fighter, Match, MoveDef, Side } from '../sim/types';
import { closeRange, zoneOf } from '../sim/zones';
import { behindOnCards } from '../sim/corner';
import { AttackMemory } from './memory';

type PressKey = 'light' | 'heavy' | 'kick' | 'grab' | 'block' | 'up' | 'down' | 'left' | 'right';

/** Stile, die oft die Auslage wechseln. */
const SWITCHERS = ['kickboxing', 'karate', 'muaythai'];

/**
 * Computergegner. Liest den Match-Zustand und erzeugt dieselben Eingaben wie die Tastatur.
 * Reagiert mit Verzögerung und spielt nach dem KI-Profil seines Stils.
 */
/** Ein Schlag, den die KI gerade setzen könnte. */
type Choice = { key: PressKey; down: boolean; arc: boolean; body: boolean };

/** Ab so schweren Armen teilt sich die KI die Kraft ein: seltener schlagen, mehr bewegen. */
const HEAVY_ARMS = 65;

/** Reichweite des längsten Körperschlags (0: keiner). */
function bodyReach(me: Fighter): number {
  const mv = me.style.moves;
  let best = 0;
  for (const move of [mv.j, mv.k, mv.l, mv.downK, mv.downL]) if (move && zoneOf(move) === 'body') best = Math.max(best, move.reach);
  return best;
}

export class AiController {
  private rng: Rng;
  private prev: Buttons = emptyButtons();
  private moveDir: -1 | 0 | 1 = 0;
  private planTicks = 0;
  private handledThreat = -1;
  private guardUntil = 0;
  private duckUntil = 0;
  private sprawlDone = -1;
  private defendDone = -1;
  private defendPlan = { id: -1, correct: false };
  private nextSubPress = 0;
  private breakClinch = false;
  private clinchStart = -1;
  /** Am Boden: bis wann die Entscheidung gilt, ob Gewicht verlagert wird, und zu welcher Seite. */
  private work = { until: -1, on: false, dir: 'left' as 'left' | 'right' };
  private memory: AttackMemory;
  private seenStrike = -1;
  private predicted = false;
  private punishUntil = -1;
  private seenFeint = -1;
  private oppFeints: number[] = [];
  private feintFollowUntil = -1;
  /** Seitschritt: in diesem Tick auslösen (−1: keiner), Richtung; danach aus dem Winkel angreifen. */
  private stepAt = -1;
  private stepDir: 1 | -1 = 1;
  private angleUntil = -1;
  private seenStep = -1;

  constructor(seed: number, readonly reaction = 14) {
    this.rng = { seed: seed >>> 0 || 1 };
    this.memory = new AttackMemory(reaction <= 14 ? 3 : 5);
  }

  decide(m: Match, side: Side): Intent {
    const want = this.think(m, side);
    const now = { ...want.hold };
    for (const k of want.press) {
      // Flanke nur möglich, wenn die Taste im letzten Tick nicht gehalten war
      if (!this.prev[k]) now[k] = true;
    }
    const intent = makeIntent(this.prev, now);
    this.prev = now;
    return intent;
  }

  private r(): number {
    return random(this.rng);
  }

  private think(m: Match, side: Side): { hold: Buttons; press: PressKey[] } {
    const hold = emptyButtons();
    const press: PressKey[] = [];
    const me = m.fighters[side];
    const opp = m.fighters[1 - side];
    const toward = opp.x >= me.x ? 'right' : 'left';
    const away = toward === 'right' ? 'left' : 'right';
    switch (m.phase) {
      case 'distance':
        this.distance(m, me, opp, hold, press, toward, away);
        break;
      case 'clinch':
        this.clinch(m, me, opp, hold, press, toward, away);
        break;
      case 'ground':
        this.ground(m, me, hold, press);
        break;
      case 'submission':
        if (m.tick >= this.nextSubPress) {
          press.push('light');
          this.nextSubPress = m.tick + 9 + Math.floor(this.r() * 7);
        }
        break;
      case 'knockdown': {
        const k = m.knockdown!;
        if (k.downed !== side) {
          const p = me.style.ai;
          const wantsFollow = p.grappleBias > 0.3 || p.groundStrikeBias > 0.6;
          if (wantsFollow && k.ticks > this.reaction) {
            if (Math.abs(opp.x - me.x) > 100) hold[toward] = true;
            else if (this.r() < 0.15) press.push('grab');
          }
        }
        break;
      }
      default:
        break;
    }
    return { hold, press };
  }

  private distance(m: Match, me: Fighter, opp: Fighter, hold: Buttons, press: PressKey[],
    toward: 'left' | 'right', away: 'left' | 'right'): void {
    const p = me.style.ai;
    const st = me.style.stats;
    const dist = Math.abs(opp.x - me.x);
    const oa = opp.action;

    // Verteidigung gegen Schläge
    if (oa.kind === 'strike' && oa.frame < oa.startup) {
      const start = m.tick - opp.actionTicks;
      if (this.seenStrike !== start) {
        // Muster: erwartet sie genau diesen Schlag, liest sie ihn sofort und bestraft danach härter
        this.seenStrike = start;
        this.predicted = this.memory.predict() === oa.move.id;
        this.memory.observe(oa.move.id);
        if (this.predicted) this.punishUntil = m.tick + 40;
      }
      // Die KI liest die Ausholbewegung: Bei der Standard-Reaktionszeit (14) erkennt sie einen Schlag nach
      // gut 60 % seines Startups; ab einer Reaktionszeit von 23 erkennt sie ihn erst, wenn er schon trifft.
      const seeAt = this.predicted ? 2 : Math.max(2, Math.floor(oa.startup * Math.min(1, this.reaction / 23)));
      if (opp.actionTicks >= seeAt && this.handledThreat !== start) {
        this.handledThreat = start;
        // Grappler tauchen unter hohen Schlägen zum Shoot ab
        const canAct = me.action.kind === 'idle' || me.action.kind === 'walk' || me.action.kind === 'block';
        if (canAct && oa.move.height === 'high' && dist <= me.style.grappling.shoot.range && me.stamina >= 30
          && this.r() < p.grappleBias * 0.5) {
          hold[toward] = true;
          press.push('grab');
          return;
        }
        const defend = this.predicted ? 0.85 : 0.35 + st.headMovement / 300;
        // gegen einen geraden Schlag zur Seite treten, wenn noch Zeit ist (nicht, wenn sie das Muster schon liest)
        const stepInTime = oa.startup - oa.frame >= 4;
        if (canAct && !this.predicted && !oa.move.arc && stepInTime && dist <= oa.move.reach + 20 && this.r() < st.footwork / 250) {
          this.planStep(m, me);
        } else if (dist <= oa.move.reach + 20 && this.r() < defend) {
          // Ducken nur, wenn bis zum Treffer noch Zeit ist; gegen schnelle Schläge hilft nur der Block
          const duckInTime = oa.startup - oa.frame > duckFrames(me) + 1;
          if (oa.move.height === 'high' && st.headMovement > 60 && duckInTime && this.r() < 0.6) this.duckUntil = m.tick + 20;
          else this.guardUntil = m.tick + oa.startup + oa.move.active + 4;
        }
      }
    }
    // Seitschritt des Gegners: mit einem Bogenschlag nachsetzen
    if (oa.kind === 'sidestep') {
      const start = m.tick - opp.actionTicks;
      if (opp.actionTicks >= Math.min(oa.total - 1, Math.floor(this.reaction / 2)) && this.seenStep !== start) {
        this.seenStep = start;
        const arcs = this.movesInRange(me, opp).filter((mv) => mv.arc);
        const free = me.action.kind === 'idle' || me.action.kind === 'walk' || me.action.kind === 'block';
        if (free && arcs.length > 0 && this.r() < 0.35) {
          const pick = arcs[Math.floor(this.r() * arcs.length)];
          if (pick.down) hold.down = true;
          press.push(pick.key);
          return;
        }
      }
    }
    // Finten: Anfangs fällt sie darauf herein, bei Dauer-Finten immer seltener
    if (oa.kind === 'feint') {
      const start = m.tick - opp.actionTicks;
      const seeAt = Math.max(2, Math.floor(oa.total * Math.min(1, this.reaction / 23)));
      if (opp.actionTicks >= seeAt && this.seenFeint !== start) {
        this.seenFeint = start;
        this.oppFeints = this.oppFeints.filter((t) => m.tick - t < 180);
        const k = this.oppFeints.length;
        this.oppFeints.push(m.tick);
        const fooled = Math.min(0.8, Math.max(0.25, 0.25 + this.reaction / 40)) * 0.5 ** k;
        if (dist <= 160 && this.r() < fooled) this.guardUntil = m.tick + 14;
      }
    }
    // Sprawl gegen Shoots
    if (oa.kind === 'grapple' && oa.grapple === 'shoot') {
      const start = m.tick - opp.actionTicks;
      const when = Math.max(this.reaction, oa.startup - 10);
      if (oa.frame >= when && this.sprawlDone !== start) {
        this.sprawlDone = start;
        if (this.r() < 0.3 + (st.tdDefense / 100) * 0.6) press.push('block');
      }
    }
    if (me.action.kind !== 'idle' && me.action.kind !== 'walk' && me.action.kind !== 'block' && me.action.kind !== 'duck') return;
    if (this.stepAt >= 0 && m.tick >= this.stepAt) {
      // Leertaste halten und W (nach hinten) bzw. S (nach vorn) tippen
      this.stepAt = -1;
      hold.block = true;
      press.push(this.stepDir === 1 ? 'up' : 'down');
      this.angleUntil = m.tick + 14 + 24;
      return;
    }
    if (m.tick < this.duckUntil) {
      hold.down = true;
      return;
    }
    if (m.tick < this.guardUntil) {
      hold.block = true;
      return;
    }

    const tired = me.stamina < 30;
    const heavyArms = me.arms >= HEAVY_ARMS;
    const punish = this.movesInRange(me, opp);
    // nach dem eigenen Seitschritt: aus dem Winkel angreifen
    if (m.tick < this.angleUntil && punish.length > 0 && this.r() < 0.3) {
      const pick = this.choose(punish, opp);
      if (pick.down) hold.down = true;
      press.push(pick.key);
      this.angleUntil = -1;
      return;
    }
    // Nach eigener Finte: zuschlagen, solange der Gegner offen ist
    if (m.tick < this.feintFollowUntil && opp.openUntil > m.tick && punish.length > 0) {
      const pick = this.choose(punish, opp);
      if (pick.down) hold.down = true;
      press.push(pick.key);
      this.feintFollowUntil = -1;
      return;
    }
    // Offene Gegner bestrafen (nach Sprawl, getroffen, ins Leere gegriffen)
    const open = oa.kind === 'stumble' || oa.kind === 'hitstun';
    const punishChance = m.tick < this.punishUntil ? 0.6 : 0.25;
    if (open && punish.length > 0 && this.r() < punishChance) {
      const pick = this.choose(punish, opp);
      if (pick.down) hold.down = true;
      press.push(pick.key);
      return;
    }
    // Grappler: Clinch oder Shoot
    if (dist < 130 && this.r() < p.grappleBias * 0.025 && !tired) {
      const shootShare = st.takedown / Math.max(1, st.takedown + st.throws);
      if (dist <= me.style.grappling.shoot.range + 10 && this.r() < shootShare) {
        hold[toward] = true;
        press.push('grab');
        return;
      }
      if (dist <= GRAB_RANGE + 10) {
        press.push('grab');
        return;
      }
    }
    // In den Seilen: herausdrehen, solange gerade kein Schlag kommt
    const meRopes = atRopes(me, opp, m);
    // im Käfig kann man nicht herausdrehen
    if (meRopes && venueOf(m).pivot && oa.kind !== 'strike' && this.r() < 0.02 * (0.5 + st.footwork / 100)) {
      press.push('up');
      return;
    }
    // Auslage wechseln, wenn Platz ist
    if (dist > 110 && !meRopes && this.r() < (SWITCHERS.includes(me.style.stance) ? 0.003 : 0.0015)) {
      press.push('up');
      return;
    }
    // Angreifen; Gegner in den Seilen setzen Aggressive stärker unter Druck
    const pressRopes = atRopes(opp, me, m) && p.aggression > 0.5;
    const moves = punish;
    // in der letzten Runde hinten auf den Zetteln: mehr Risiko
    const chasing = m.config.rounds > 1 && m.round === m.config.rounds && behindOnCards(m, me.side) ? 1.3 : 1;
    if (moves.length > 0 && this.r() < p.aggression * (tired ? 0.015 : 0.035) * (pressRopes ? 1.5 : 1) * chasing * (heavyArms ? 0.6 : 1)) {
      if (!tired && this.r() < 0.15) {
        hold.down = true;
        press.push('light');
        this.feintFollowUntil = m.tick + 30;
        return;
      }
      const pick = this.choose(moves, opp);
      if (pick.down) hold.down = true;
      press.push(pick.key);
      return;
    }
    // Umkreisen: im Mittelfeld ab und zu von sich aus zur Seite treten
    if (!tired && oa.kind !== 'strike' && dist > 90 && dist < 200 && this.r() < 0.002 * (st.footwork / 100)) {
      this.planStep(m, me);
      return;
    }
    // Bewegen
    if (pressRopes && dist > p.preferredRange) {
      hold[toward] = true;
      return;
    }
    if (this.planTicks <= 0) {
      let pref = tired ? p.preferredRange + 60 : heavyArms ? p.preferredRange + 40 : p.preferredRange;
      // bekommt der Gegner keine Luft: in Reichweite der Körperschläge gehen
      const reach = opp.winded > 0 ? bodyReach(me) : 0;
      if (reach > 0) pref = Math.min(pref, reach * 0.7);
      const roll = this.r();
      if (dist > pref + 15) this.moveDir = roll < 0.85 ? 1 : 0;
      else if (dist < pref - 15) this.moveDir = roll < 0.6 ? -1 : 0;
      else this.moveDir = roll < 0.3 ? 1 : roll < 0.55 ? -1 : 0;
      this.planTicks = 8 + Math.floor(this.r() * 18);
    }
    this.planTicks--;
    if (this.moveDir === 1) hold[toward] = true;
    if (this.moveDir === -1) hold[away] = true;
  }

  /** Bekommt der Gegner keine Luft, meist zum Körper nachsetzen; sonst irgendein Schlag. */
  private choose(moves: Choice[], opp: Fighter): Choice {
    const body = opp.winded > 0 ? moves.filter((mv) => mv.body) : [];
    const pool = body.length > 0 && this.r() < 0.8 ? body : moves;
    return pool[Math.floor(this.r() * pool.length)];
  }

  /** Seitschritt für den nächsten handlungsfähigen Tick vormerken, zur Ringmitte hin. */
  private planStep(m: Match, me: Fighter): void {
    this.stepAt = m.tick;
    if (me.z > 4) this.stepDir = -1;
    else if (me.z < -4) this.stepDir = 1;
    else this.stepDir = this.r() < 0.5 ? 1 : -1;
    // an der Kante immer zur Mitte
    if (Math.abs(me.z) > RING_DEPTH - 8) this.stepDir = me.z > 0 ? -1 : 1;
  }

  private movesInRange(me: Fighter, opp: Fighter): Choice[] {
    const mv = me.style.moves;
    const dist = planeDist(me, opp);
    const off = offLine(me, opp);
    const out: Choice[] = [];
    const add = (move: MoveDef | null, key: PressKey, down: boolean) => {
      // im Wirkbereich: nicht nur gestreift (> 0.9) und nicht zu nah (< 0.35), nah-taugliche Schläge auch eng
      if (!move || dist > move.reach * 0.88 || dist < move.reach * (closeRange(move) ? 0.3 : 0.55)) return;
      // und auf der Linie (gerade Schläge) bzw. nah genug daran (Bogenschläge)
      if (off > lineFor(move) * 0.9) return;
      out.push({ key, down, arc: !!move.arc, body: zoneOf(move) === 'body' });
    };
    add(mv.j, 'light', false);
    add(mv.j, 'light', false);
    add(mv.k, 'heavy', false);
    add(mv.l, 'kick', false);
    add(mv.downK, 'heavy', true);
    add(mv.downL, 'kick', true);
    return out;
  }

  private clinch(m: Match, me: Fighter, opp: Fighter, hold: Buttons, press: PressKey[], toward: 'left' | 'right', away: 'left' | 'right'): void {
    const p = me.style.ai;
    const st = me.style.stats;
    const oa = opp.action;
    const start = m.tick - m.clinch!.ticks;
    if (this.clinchStart !== start) {
      // Neuer Clinch: entscheiden, ob gelöst wird
      this.clinchStart = start;
      this.breakClinch = p.grappleBias < 0.2 && st.clinch < 60 && this.r() < 0.7;
    }
    if (oa.kind === 'grapple' && oa.grapple === 'clinchTakedown') {
      const start = m.tick - opp.actionTicks;
      const when = Math.max(this.reaction, oa.startup - 10);
      if (oa.frame >= when && this.sprawlDone !== start) {
        this.sprawlDone = start;
        if (this.r() < 0.3 + (st.tdDefense / 100) * 0.6) press.push('block');
      }
    }
    if (me.action.kind !== 'idle' && me.action.kind !== 'block') return;
    if (this.breakClinch) {
      hold[away] = true;
      if (this.r() < 0.03) press.push('light');
      return;
    }
    // Griffkampf: um die Innenposition pummeln, öfter, wenn man kontrolliert wird
    const ctrl = controlOf(m, me.side);
    const pummel = (0.015 + (st.clinch / 100) * 0.03) * (ctrl < 0 ? 2 : 1);
    if (m.clinch!.pummelCd[me.side] === 0 && this.r() < pummel) {
      press.push(toward);
      return;
    }
    // mit der Innenposition öfter Knie und Takedown
    const inside = ctrl * 100 >= INSIDE ? 1.5 : 1;
    const roll = this.r();
    if (roll < p.grappleBias * 0.08 * inside) {
      if (me.style.grappling.canPullGuard && this.r() < 0.35) hold.down = true;
      press.push('grab');
    } else if (roll < (p.grappleBias * 0.08 + 0.05 * (0.4 + st.clinch / 100)) * inside) {
      const r2 = this.r();
      press.push(st.clinch > 70 && r2 < 0.6 ? 'kick' : r2 < 0.5 ? 'light' : 'heavy');
    }
  }

  private ground(m: Match, me: Fighter, hold: Buttons, press: PressKey[]): void {
    const g = m.ground!;
    const p = me.style.ai;
    const st = me.style.stats;
    const top = g.top === me.side;
    const pos = POSITIONS[g.position];
    // Gewicht verlagern: alle 40 Ticks neu entscheiden, ob gearbeitet wird
    if (m.tick >= this.work.until) {
      const stat = top ? st.groundOffense : st.groundDefense;
      this.work = { until: m.tick + 40, on: this.r() < 0.35 + (stat / 100) * 0.55, dir: this.r() < 0.5 ? 'left' : 'right' };
    }
    if (this.work.on) hold[this.work.dir] = true;
    // Abwehr
    // Abwehr: einmal je Aktion entscheiden, ob das Timing gelingt; dann in der Zone drücken
    if (g.pending && g.pending.by !== me.side) {
      const p = g.pending;
      const id = m.tick - p.frame;
      if (this.defendPlan.id !== id) this.defendPlan = { id, correct: this.r() < 0.4 + (st.groundDefense / 100) * 0.3 };
      if (this.defendPlan.correct && this.defendDone !== id && p.frame >= Math.max(defenseZoneStart(p.window), this.reaction)) {
        this.defendDone = id;
        press.push('block');
      }
      return;
    }
    if (g.strike && g.strike.by !== me.side && g.strike.frame >= this.reaction / 2) {
      hold.block = this.r() < 0.9;
      return;
    }
    if (g.pending || g.strike || g.cooldown[me.side] > 0) return;
    if (this.r() > 0.06) return;
    const options: { w: number; act: () => void }[] = [];
    const dirKey = this.work.on ? this.work.dir : this.r() < 0.5 ? 'left' : 'right';
    // auf Vorteil warten statt blind zu versuchen
    const patience = 0.4 + 1.2 * Math.max(0, advantageOf(g, me.side));
    const strikeMult = top ? pos.strikeTop : pos.strikeBottom;
    if (strikeMult > 0) {
      options.push({ w: p.groundStrikeBias * strikeMult, act: () => press.push(this.r() < 0.6 ? 'light' : 'heavy') });
    }
    const sub = availableSub(me, g.position, top, false);
    if (sub) options.push({ w: p.subBias * (st.submissions / 100) * 1.5 * patience, act: () => press.push('kick') });
    if (top) {
      if (pos.advance) options.push({ w: (0.25 + (st.groundOffense / 100) * 0.5) * patience, act: () => { hold[dirKey] = true; press.push('grab'); } });
      // Striker stehen aus der Guard des Gegners lieber auf
      const inGuard = g.position === 'closedGuard' || g.position === 'halfGuard';
      if (pos.topCanStand) options.push({ w: p.standUpBias * (inGuard ? 1 : 0.2), act: () => { hold.up = true; press.push('grab'); } });
    } else {
      if (pos.bottomCanStand) options.push({ w: p.standUpBias, act: () => { hold.up = true; press.push('grab'); } });
      if (pos.sweep || pos.escape) options.push({ w: (0.35 + (st.groundOffense / 100) * 0.3) * patience, act: () => { hold[dirKey] = true; press.push('grab'); } });
    }
    const total = options.reduce((s, o) => s + o.w, 0);
    if (total <= 0) return;
    let roll = this.r() * total;
    for (const o of options) {
      roll -= o.w;
      if (roll <= 0) {
        o.act();
        return;
      }
    }
  }
}

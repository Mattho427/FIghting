import { emptyButtons, makeIntent, type Buttons, type Intent } from '../src/core/input';
import type { Drill, DrillCall, DrillResult, TrainerLines } from '../src/drills/types';
import { isActionable } from '../src/sim/standup';
import type { Fighter, MoveDef } from '../src/sim/types';

export type Bot = (d: Drill) => Intent;

export const LINES: TrainerLines = {
  greet: ['Hallo.'],
  praise: ['Gut!', 'Sauber!'],
  scold: ['Nein!', 'Nochmal!'],
  rankUp: ['Aufstieg!'],
  locked: ['Noch nicht.'],
  quick: ['Schnell.'],
};

/** Lässt die Übung laufen, bis sie fertig ist oder maxTicks erreicht sind. */
export function runDrill(d: Drill, bot: Bot, maxTicks: number): DrillResult {
  while (!d.done && d.tick < maxTicks) d.step(bot(d));
  return d.result();
}

/** Tasten mit Flanken wie bei der Tastatur: eine Taste kann nur gedrückt werden, wenn sie vorher los war. */
class Keys {
  private prev = emptyButtons();
  intent(hold: Partial<Buttons>, press: (keyof Buttons)[]): Intent {
    const now = { ...emptyButtons(), ...hold };
    for (const k of press) if (!this.prev[k]) now[k] = true;
    const i = makeIntent(this.prev, now);
    this.prev = now;
    return i;
  }
}

export function idleBot(): Bot {
  const k = new Keys();
  return () => k.intent({}, []);
}

/** Drückt jeden 2. Tick reihum J, K, L, Leertaste, I. */
export function mashBot(): Bot {
  const k = new Keys();
  const order: (keyof Buttons)[] = ['light', 'heavy', 'kick', 'block', 'grab'];
  let n = 0;
  return (d) => {
    if (d.tick % 2 === 1) return k.intent({}, []);
    return k.intent({}, [order[n++ % order.length]]);
  };
}

function moveFor(f: Fighter, c: DrillCall): MoveDef | null {
  const mv = f.style.moves;
  if (c.key === 'light') return mv.j;
  if (c.key === 'heavy') return c.down ? mv.downK : mv.k;
  if (c.key === 'kick') return c.down ? mv.downL : mv.l;
  return null;
}

/** Spielt jede Übung so, wie sie gedacht ist: liest die Ansage und die Lage. */
export function perfectBot(): Bot {
  const k = new Keys();
  let answered = -1;
  let inoutPhase: 'set' | 'out' = 'set';
  return (d) => {
    const me = d.match.fighters[0];
    const opp = d.match.fighters[1];
    const toward: keyof Buttons = opp.x >= me.x ? 'right' : 'left';
    const away: keyof Buttons = toward === 'right' ? 'left' : 'right';
    const dist = Math.abs(opp.x - me.x);
    const hold: Partial<Buttons> = {};
    const press: (keyof Buttons)[] = [];
    if (d.id === 'inout') {
      // rein mit J aus der Distanz, sofort wieder raus
      if (me.action.kind === 'strike') inoutPhase = 'out';
      else if (inoutPhase === 'out') {
        if (dist < 140) hold[away] = true;
        else inoutPhase = 'set';
      } else if (dist > 134) hold[toward] = true;
      else if (dist < 130) hold[away] = true;
      else if (isActionable(me)) press.push('light');
      return k.intent(hold, press);
    }
    const c = d.call;
    if (c && d.tick >= c.opensAt) {
      if (c.key === 'block') {
        if (c.down) hold.down = true;
        else hold[away] = true;
      } else if (answered !== c.opensAt && isActionable(me)) {
        const mv = moveFor(me, c);
        const mid = Math.min(c.opensAt + 8, c.closesAt);
        if (mv && dist - mv.lunge > mv.reach - 4) hold[toward] = true;
        else if (d.tick >= mid) {
          press.push(c.key);
          if (c.down) hold.down = true;
          answered = c.opensAt;
        }
      }
    }
    return k.intent(hold, press);
  };
}

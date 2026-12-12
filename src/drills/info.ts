import type { DrillCall, DrillId, PressKey } from './types';

export interface DrillInfo {
  name: string;
  /** Kurz erklärt, was zu tun ist (mit Tasten). */
  howto: string;
  /** Trainer hält die Pratzen (steht als Partner im Bild). */
  pads: boolean;
}

export const DRILL_INFO: Record<DrillId, DrillInfo> = {
  pads: { name: 'Pratzen', pads: true, howto: 'Schlag die Ansage genau im Takt auf die Pratzen. J Jab, K Cross, L wie angesagt. Hämmern gibt Abzug.' },
  evade: { name: 'Kopfbewegung', pads: false, howto: 'Der Trainer holt sichtbar aus. Hohe Schläge: S ducken. Sonst raus (weg vom Trainer). Leertaste blockt zur Not.' },
  kickPads: { name: 'Pratzen', pads: true, howto: 'Hand-Fuß-Kombos im Takt: J, K, L wie angesagt, S dazu halten, wenn S dasteht.' },
  counter: { name: 'Distanz', pads: false, howto: 'Weich dem Angriff aus (S oder raus) und konter sofort mit J, solange die Ansage leuchtet.' },
  thaiPads: { name: 'Thai-Pads', pads: true, howto: 'Kicks, Ellbogen und Teep auf Ansage, genau im Takt. S dazu halten, wenn S dasteht.' },
  clinchKnees: { name: 'Clinch-Knie', pads: false, howto: 'Im Clinch bleiben. Bei „Knie!“ sofort die angesagte Taste – nur dann öffnet er die Deckung.' },
  shootTiming: { name: 'Shoot unter dem Schlag', pads: false, howto: 'Der Partner jabbt. Sobald er ausholt: auf ihn zu laufen und I – unter dem Schlag zum Takedown.' },
  sprawl: { name: 'Sprawl', pads: false, howto: 'Der Partner schießt auf deine Beine. Bei „Sprawl!“ sofort Leertaste. Zu früh ist auch falsch.' },
  throws: { name: 'Würfe', pads: false, howto: 'Im Clinch auf das „Jetzt!“ des Sensei warten und dann I – der Wurf gelingt nur im richtigen Moment.' },
  osaekomi: { name: 'Osaekomi', pads: false, howto: 'Oben halten. Will der Partner raus: Leertaste, sobald der Balken die gelbe Zone erreicht – nicht früher.' },
  positions: { name: 'Positions-Drill', pads: false, howto: 'Angriffe des Partners: Leertaste in der gelben Zone. Bei „Pass!“, „Sweep!“, „Befreien!“ selbst mit I.' },
  subChain: { name: 'Submission-Kette', pads: false, howto: 'Bei der Ansage mit L (S + L) ansetzen, dann im Takt des Rings drücken – nicht hämmern.' },
  inout: { name: 'Ein- und Ausstieg', pads: false, howto: 'Aus der Distanz rein, mit J treffen und sofort wieder raus. Wer drin stehen bleibt, kassiert.' },
  counterKick: { name: 'Konter-Kick', pads: false, howto: 'Weich dem Angriff aus und konter sofort mit L (Kick), solange die Ansage leuchtet.' },
};

const KEY_LABEL: Record<PressKey, string> = { light: 'J', heavy: 'K', kick: 'L', block: 'LEERTASTE', grab: 'I' };

/** Tastenhinweis zu einer Ansage, z. B. „S + L“. */
export function callKeys(c: DrillCall): string {
  return `${c.down ? 'S + ' : c.toward ? 'D + ' : ''}${KEY_LABEL[c.key]}`;
}

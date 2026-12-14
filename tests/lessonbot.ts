import type { Intent } from '../src/core/input';
import type { Lesson } from '../src/drills/lesson';
import { intent } from './helpers';

/** Spielt die Lektion wie ein ordentlicher Anfänger. */
export function bot(l: Lesson): Intent {
  const t = l.tick;
  const p = l.match.fighters[1].action;
  switch (l.current) {
    case 'walkIn': return intent({ right: true });
    case 'walkOut': return intent({ left: true });
    case 'block': return intent({ block: true });
    case 'jab': return t % 30 === 0 ? intent({}, { light: true }) : intent();
    case 'heavy': return t % 45 === 0 ? intent({}, { heavy: true }) : intent();
    case 'kick': return t % 50 === 0 ? intent({}, { kick: true }) : intent();
    case 'sprawl': return p.kind === 'grapple' && p.frame === 2 ? intent({}, { block: true }) : intent();
    case 'clinch': return t % 20 === 0 ? intent({}, { grab: true }) : intent();
    case 'breakClinch': return intent({ up: true });
    case 'takedown': return t % 30 === 0 ? intent({ right: true }, { grab: true }) : intent({ right: true });
    case 'standUp': return t % 30 === 0 ? intent({}, { up: true }) : intent();
    default: return intent();
  }
}


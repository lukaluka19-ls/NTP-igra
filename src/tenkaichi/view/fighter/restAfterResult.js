// What a fighter is drawn doing where the fight does not say: their part in the entrance, and at the
// end of a match. The sim stops moving whoever was not thrown once the match has its result, which
// would leave them mid-blow or mid-flight for as long as it stands, so they are drawn at rest instead:
// the winners in triumph, the beaten slumped unless a blow has floored them.

import { STATES } from '../../sim/states.js';

const STILL = Object.freeze({ x: 0, y: 0, z: 0 });

const isThrown = state => STATES[state].motion === 'thrown';

// 'intro', 'victory', 'defeat' or null, for the fighter at this index and of this team
// entrants: the indexes of those whose turn it is in the entrance, or null. result: the match's, or null
export function pickPart(index, team, { entrants, result }) {
  if (entrants) return entrants.includes(index) ? 'intro' : null;
  if (!result || result.winner === null) return null;    // still fighting, or a draw
  return result.winner === team ? 'victory' : 'defeat';
}

// whether what the sim has of them is what is to be seen: the winner gets up, the others lie
function keepsPose({ state }, part) {
  return isThrown(state) || (state === 'down' && part !== 'victory');
}

export function restAfterResult(fighter, result, part = null) {
  if (part === 'intro') return { ...fighter, part };
  if (!result || keepsPose(fighter, part)) return fighter;
  return { ...fighter, state: fighter.pos.y > 0 ? 'hover' : 'idle', vel: STILL, attack: null, part };
}

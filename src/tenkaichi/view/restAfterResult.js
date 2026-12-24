// The sim stops moving whoever was not thrown once the match has its result, which would leave them
// mid-blow or mid-flight for as long as the result stands. They are drawn at rest instead.

import { STATES } from '../sim/states.js';

const STILL = Object.freeze({ x: 0, y: 0, z: 0 });

const keepsPose = state => STATES[state].motion === 'thrown' || state === 'down';

export function restAfterResult(fighter, result) {
  if (!result || keepsPose(fighter.state)) return fighter;
  return { ...fighter, state: fighter.pos.y > 0 ? 'hover' : 'idle', vel: STILL, attack: null };
}

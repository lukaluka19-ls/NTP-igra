// Signature: drinks a barrel of beer and is stronger and quicker for 6 s. The numbers are those of
// BOOSTS.beer in the 2D game; here the size is only drawn and reach stays as it was.

import { STATES } from '../sim/states.js';

export const GULPED_AT = 75, LAST_TICK = 92;
const SAFE_FROM = 8;    // metres: the computer drinks only this far off, or while the other one is down

export const beer = Object.freeze({
  boost: Object.freeze({ ticks: 360, damage: 1.5, speed: 1.15, size: 1.25 }),
  suits: ({ me, foe, reach }) => !me.boost && (reach >= SAFE_FROM || Boolean(STATES[foe.state].untouchable)),
  update(cast) {
    if (cast.tick === GULPED_AT) cast.boost();
    return cast.tick >= LAST_TICK;
  },
});

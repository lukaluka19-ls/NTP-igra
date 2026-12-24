// Signature: a sniff of glue, and for 2 s he is 15% stronger and quicker. The numbers are those of
// BOOSTS.glue in the 2D game.

import { STATES } from '../sim/states.js';

export const SNIFFS_AT = Object.freeze([12, 26, 40]), SNORT_AT = 54, LAST_TICK = 72;
const SAFE_FROM = 5;    // metres: the computer sniffs only this far off, or while the other one is down

export const sniff = Object.freeze({
  boost: Object.freeze({ ticks: 120, damage: 1.15, speed: 1.15, size: 1 }),
  suits: ({ me, foe, reach }) => !me.boost && (reach >= SAFE_FROM || Boolean(STATES[foe.state].untouchable)),
  update(cast) {
    if (SNIFFS_AT.includes(cast.tick)) cast.report('sniffed');
    if (cast.tick === SNORT_AT) cast.boost();
    return cast.tick >= LAST_TICK;
  },
});

// Signature: a sniff of glue, and for 2 s he is 15% stronger and quicker. The numbers are those of
// BOOSTS.glue in the 2D game.

import { STATES } from '../sim/states.js';

export const SNIFFS_AT = Object.freeze([12, 26, 40]), SNORT_AT = 54, LAST_TICK = 72;
export const sniff = Object.freeze({
  boost: Object.freeze({ ticks: 120, damage: 1.15, speed: 1.15, size: 1 }),
  // for the computer: so little is gained that it sniffs only for free, and keeps the energy for the glue
  suits: ({ me, foe }) => !me.boost && Boolean(STATES[foe.state].untouchable),
  update(cast) {
    if (SNIFFS_AT.includes(cast.tick)) cast.report('sniffed');
    if (cast.tick === SNORT_AT) cast.boost();
    return cast.tick >= LAST_TICK;
  },
});

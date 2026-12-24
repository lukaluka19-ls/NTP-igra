// Super: PRAVA VISINA. For 8 s he is drawn at half his size and hits 50% harder; reach and the body
// that can be hit stay as they were. The numbers are those of BOOSTS.prava in the 2D game.

import { STATES } from '../sim/states.js';

export const SHRINK_AT = 30, LAST_TICK = 56;
const SAFE_FROM = 8;    // metres: the computer shrinks only this far off, or while the other one is down

export const prava = Object.freeze({
  boost: Object.freeze({ ticks: 480, damage: 1.5, speed: 1, size: 0.5 }),
  suits: ({ me, foe, reach }) => !me.boost && (reach >= SAFE_FROM || Boolean(STATES[foe.state].untouchable)),
  update(cast) {
    if (cast.tick === SHRINK_AT) {
      cast.boost();
      cast.report('cheer');
    }
    return cast.tick >= LAST_TICK;
  },
});

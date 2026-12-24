// Super: rage. For 6 s he hits 25% harder, moves a little quicker and takes 40% less from a blow, and
// is drawn big and red; the size is only drawn. The numbers are those of BOOSTS.rage in the 2D game.

import { STATES } from '../sim/states.js';

export const BLOW_UP_AT = 40, LAST_TICK = 64;
const SAFE_FROM = 8;    // metres: the computer works itself up only this far off, or while the other one is down

export const rage = Object.freeze({
  boost: Object.freeze({ ticks: 360, damage: 1.25, speed: 1.05, size: 1.3, armor: 0.6 }),
  suits: ({ me, foe, reach }) => !me.boost && (reach >= SAFE_FROM || Boolean(STATES[foe.state].untouchable)),
  update(cast) {
    if (cast.tick === BLOW_UP_AT) {
      cast.boost();
      cast.report('cheer');
    }
    return cast.tick >= LAST_TICK;
  },
});

// Signature and super in one: four red pills. He hits half as hard again for 30 s, but drops dead
// unless the fight is won within 15 s (never in training). The times are those of the 2D game.

import { STATES } from '../sim/states.js';
import { MAX_ENERGY, MAX_HEALTH } from '../sim/tuning.js';

export const SWALLOWS_AT = Object.freeze([14, 24, 34, 44]), KICK_IN = 54, LAST_TICK = 70;
export const DOOM_TICKS = 900;
const SAFE_FROM = 4;                        // metres
// the computer takes them only against one with no more than this, and once its bar is full
const NEARLY_BEATEN = MAX_HEALTH * 0.27;

export const pills = Object.freeze({
  unsaved: true,    // for the computer: it waits on their health, so no bar is kept for it
  boost: Object.freeze({ ticks: 1800, damage: 1.5, speed: 1, size: 1, doom: DOOM_TICKS }),
  suits: ({ me, foe, reach }) => !me.boost && me.energy >= MAX_ENERGY && foe.health <= NEARLY_BEATEN
    && (reach >= SAFE_FROM || Boolean(STATES[foe.state].untouchable)),
  update(cast) {
    if (SWALLOWS_AT.includes(cast.tick)) cast.report('swallowed');
    if (cast.tick === KICK_IN) {
      cast.boost();
      cast.report('cheer');
    }
    return cast.tick >= LAST_TICK;
  },
});

// Signature: three Azure DevOps tickets thrown one after another, in a fan: each leaves higher or
// lower and homes back in. Each does a third of a signature's damage, so only all three do all of
// it; one who is hit while throwing keeps the rest. The times are those of the 2D game.

import { ABILITY_DAMAGE, perTick } from '../sim/tuning.js';
import { suitsThrow } from './throwing.rules.js';

export const THROWS_AT = Object.freeze([14, 22, 30]);
export const RISES = Object.freeze([0.5, 0.28, 0.06]);    // radians above the line to them
export const LAST_TICK = 44;

export const tickets = Object.freeze({
  shots: Object.freeze({
    ticket: Object.freeze({
      damage: ABILITY_DAMAGE.signature / THROWS_AT.length, speed: perTick(25), turn: perTick(1.8), radius: 0.4,
      stun: 14, push: perTick(2), blockstun: 10, guardDamage: 10, rockDamage: 0,
    }),
  }),
  suits: suitsThrow,
  update(cast) {
    const toss = THROWS_AT.indexOf(cast.tick);
    if (toss >= 0) cast.shoot('ticket', { rise: RISES[toss] });
    return cast.tick >= LAST_TICK;
  },
});

// Super: the corner comes in, and the caster leaps to head it at the other one. Block it
// or dash out of its way. The times and the damage are those of the 2D game.

import { ABILITY_DAMAGE, perTick } from '../sim/tuning.js';
import { suitsThrow } from './throwing.rules.js';

export const LEAP_AT = 18, HEAD_AT = 32, LAST_TICK = 56;

export const corner = Object.freeze({
  shots: Object.freeze({
    header: Object.freeze({
      damage: ABILITY_DAMAGE.super, speed: perTick(34), turn: perTick(1.5), radius: 0.3,
      height: 2.2,    // metres above the feet, where the head meets it
      launch: perTick(28), push: perTick(8), blockstun: 28, guardDamage: 45,
    }),
  }),
  braces: true,    // until the header is away
  suits: suitsThrow,
  update(cast) {
    if (cast.tick === 1) cast.report('kicked');
    if (cast.tick === LEAP_AT) cast.report('leapt');
    if (cast.tick === HEAD_AT) {
      cast.shoot('header');
      cast.report('butted');
      cast.data.braces = false;
    }
    return cast.tick >= LAST_TICK;
  },
});

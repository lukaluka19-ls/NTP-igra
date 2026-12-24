// Super: a penalty. The ball lies at the caster's feet while they step up, and the side held on the
// stick as it is struck curves it that way before it bends back in. Block it or dash out of its way.
// The times and the damage are those of the 2D game.

import { ABILITY_DAMAGE, perTick } from '../sim/tuning.js';
import { suitsThrow } from './throwing.rules.js';

export const ASKS_AT = 14, KICK_AT = 28, LAST_TICK = 64;
export const CURVE = 0.7;    // radians off the line to them that a fully curved ball leaves

export const penalty = Object.freeze({
  shots: Object.freeze({
    penalty: Object.freeze({
      damage: ABILITY_DAMAGE.super, speed: perTick(24), turn: perTick(2.4), radius: 0.3,
      height: 0.35,    // metres above the feet, where it lies
      launch: perTick(30), push: perTick(8), blockstun: 28, guardDamage: 45,
    }),
  }),
  braces: true,
  curves: true,    // for the computer: hold a side as it is struck
  suits: suitsThrow,
  update(cast) {
    if (cast.tick === ASKS_AT) cast.report('cheer');
    if (cast.tick === KICK_AT) {
      cast.shoot('penalty', { aside: cast.input.x * CURVE });
      cast.report('kicked');
    }
    return cast.tick >= LAST_TICK;
  },
});

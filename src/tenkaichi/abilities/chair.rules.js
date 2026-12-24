// Signature: a giant chair from over the head, which homes like an orb, only slower to turn, and
// sends flying whoever it meets.

import { ABILITY_DAMAGE, perTick } from '../sim/tuning.js';
import { suitsThrow } from './throwing.rules.js';

export const THROW_AT = 22;
const LAST_TICK = 40;

export const chair = Object.freeze({
  shots: Object.freeze({
    chair: Object.freeze({
      damage: ABILITY_DAMAGE.signature, speed: perTick(22), turn: perTick(1.2), radius: 0.7,
      height: 2.6,    // metres above the feet, where it is held
      launch: perTick(26), chaseable: true, push: perTick(8), blockstun: 24, guardDamage: 30,
    }),
  }),
  suits: suitsThrow,
  update(cast) {
    if (cast.tick === THROW_AT) cast.shoot('chair');
    return cast.tick >= LAST_TICK;
  },
});

// What a signature or super without rules of its own does: one shot, with the damage of its slot.

import { ABILITY_DAMAGE, perTick } from '../sim/tuning.js';
import { suitsThrow } from './throwing.rules.js';

const THROW_AT = 18, LAST_TICK = 36;

const createStandIn = (name, shot) => Object.freeze({
  shots: Object.freeze({ [name]: Object.freeze({ speed: perTick(24), turn: perTick(1.8), ...shot }) }),
  suits: suitsThrow,
  update(cast) {
    if (cast.tick === THROW_AT) cast.shoot(name);
    return cast.tick >= LAST_TICK;
  },
});

export const STAND_INS = Object.freeze({
  signature: createStandIn('standInShot', { damage: ABILITY_DAMAGE.signature }),
  super: createStandIn('standInSuperShot', { damage: ABILITY_DAMAGE.super, radius: 0.9, launch: perTick(30) }),
});

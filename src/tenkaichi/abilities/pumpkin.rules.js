// Signature: a pumpkin that sticks on the head it meets: for 3 s they cannot fly up or down.
// The times are those of the 2D game.

import { ABILITY_DAMAGE, perTick } from '../sim/tuning.js';
import { createThrow } from './throwing.rules.js';

export const THROW_AT = 18, LAST_TICK = 36;
export const HEAVY_TICKS = 180;

export const pumpkin = createThrow('pumpkin', {
  damage: ABILITY_DAMAGE.signature, heavyHead: HEAVY_TICKS, speed: perTick(20), turn: perTick(1.2), radius: 0.6,
  stun: 30, push: perTick(6), guardDamage: 30,
}, { throwAt: THROW_AT, lastTick: LAST_TICK });

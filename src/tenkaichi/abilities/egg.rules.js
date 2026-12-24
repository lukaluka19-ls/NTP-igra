// Signature: throws a big egg with the thrower's own face on it: heavy, so it leaves them reeling and
// wears a guard down. The times are those of the 2D game.

import { ABILITY_DAMAGE, perTick } from '../sim/tuning.js';
import { createThrow } from './throwing.rules.js';

export const THROW_AT = 18, LAST_TICK = 36;

export const egg = createThrow('egg', {
  damage: ABILITY_DAMAGE.signature, speed: perTick(21), turn: perTick(1.2), radius: 0.55,
  stun: 26, push: perTick(7), blockstun: 24, guardDamage: 35, rockDamage: 0,
}, { throwAt: THROW_AT, lastTick: LAST_TICK });

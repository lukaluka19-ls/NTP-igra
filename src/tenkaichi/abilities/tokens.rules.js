// Signature: a swarm of tokens, wide and slow. It burns: most of its damage drains away after the hit.
// The times are those of the 2D game.

import { ABILITY_DAMAGE, perTick } from '../sim/tuning.js';
import { createThrow } from './throwing.rules.js';

export const THROW_AT = 28, LAST_TICK = 46;
const BURN = Object.freeze({ ticks: 130, damage: 6.5, key: 'tokens' });

export const tokens = createThrow('swarm', {
  damage: ABILITY_DAMAGE.signature - BURN.damage, burn: BURN, speed: perTick(15), turn: perTick(1.8), radius: 0.7,
  stun: 14, push: perTick(2), rockDamage: 0,
}, { throwAt: THROW_AT, lastTick: LAST_TICK });

// Signature: spits poison, quick and small. Most of its damage is the poison, which drains for 2.5 s.
// The times are those of the 2D game.

import { ABILITY_DAMAGE, perTick } from '../sim/tuning.js';
import { createThrow } from './throwing.rules.js';

export const THROW_AT = 24, LAST_TICK = 42;
const POISON = Object.freeze({ ticks: 150, damage: 7.5, key: 'trovanje' });

export const trovanje = createThrow('poison', {
  damage: ABILITY_DAMAGE.signature - POISON.damage, burn: POISON, speed: perTick(24), turn: perTick(1.2), radius: 0.4,
  stun: 18, push: perTick(3), rockDamage: 0,
}, { throwAt: THROW_AT, lastTick: LAST_TICK });

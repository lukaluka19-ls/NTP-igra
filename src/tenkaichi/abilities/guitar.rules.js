// Signature: a riff that makes them dizzy: left and right, and forward and back, change places for 4 s.
// The times are those of the 2D game.

import { ABILITY_DAMAGE, perTick } from '../sim/tuning.js';
import { createThrow } from './throwing.rules.js';

export const THROW_AT = 26, LAST_TICK = 46;
export const REVERSED_TICKS = 240;

export const guitar = createThrow('riff', {
  damage: ABILITY_DAMAGE.signature, reverse: REVERSED_TICKS, reverseKey: 'guitar', speed: perTick(20), turn: perTick(1.8), radius: 0.7,
  stun: 20, push: perTick(3), rockDamage: 0,
}, { throwAt: THROW_AT, lastTick: LAST_TICK });

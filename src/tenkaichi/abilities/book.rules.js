// Signature: throws the HISTORY book, hard and fast: the quickest of the thrown things, so there is
// little time to get out of its way. It leaves as in the 2D game.

import { ABILITY_DAMAGE, perTick } from '../sim/tuning.js';
import { createThrow } from './throwing.rules.js';

export const THROW_AT = 14, LAST_TICK = 30;

export const book = createThrow('book', {
  damage: ABILITY_DAMAGE.signature, speed: perTick(30), turn: perTick(1.2), radius: 0.4,
  stun: 24, push: perTick(5), rockDamage: 0,
}, { throwAt: THROW_AT, lastTick: LAST_TICK });

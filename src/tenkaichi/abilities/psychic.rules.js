// Signature: a wave from the mind that dazes for 3 s, or until the third hit. Within the rules of a
// daze: one dazed a moment ago is only staggered. The times are those of the 2D game.

import { ABILITY_DAMAGE, perTick } from '../sim/tuning.js';
import { createThrow } from './throwing.rules.js';

export const THROW_AT = 34, LAST_TICK = 50;
export const DAZE = 180, DAZE_HITS = 3;

export const psychic = createThrow('psychic', {
  damage: ABILITY_DAMAGE.signature, daze: DAZE, dazeHits: DAZE_HITS, dazeKey: 'psychic', speed: perTick(18), turn: perTick(1.8),
  radius: 0.7, push: perTick(2), rockDamage: 0,
}, { throwAt: THROW_AT, lastTick: LAST_TICK });

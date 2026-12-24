// Super: the whole tube squeezed into one big, wide blob of glue. Whoever it meets stands
// stuck for 2 s, as with the other dazes: the third blow on them ends it by throwing them, and one
// dazed a moment ago is only staggered. The times are those of the 2D game; the blob flies faster.

import { ABILITY_DAMAGE, perTick } from '../sim/tuning.js';
import { createThrow } from './throwing.rules.js';

export const FIRE_AT = 30, LAST_TICK = 46;
export const GLUED_TICKS = 120, GLUE_HITS = 3;
const SQUEEZE_EVERY = 10;

const thrown = createThrow('glue', {
  damage: ABILITY_DAMAGE.super, daze: GLUED_TICKS, dazeHits: GLUE_HITS, dazeKey: 'superglue', speed: perTick(24),
  turn: perTick(1.8), radius: 0.9, stun: 40, push: perTick(2), blockstun: 28, guardDamage: 45, rockDamage: 0,
}, { throwAt: FIRE_AT, lastTick: LAST_TICK });

export const superglue = Object.freeze({
  ...thrown,
  update(cast) {
    if (cast.tick < FIRE_AT && cast.tick % SQUEEZE_EVERY === 0) cast.report('squeezed');
    return thrown.update(cast);
  },
});

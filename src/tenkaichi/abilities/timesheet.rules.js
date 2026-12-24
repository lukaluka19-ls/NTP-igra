// Super: a fine for the missing timesheet, shot at them as a 5000 dinar bill. It flies fast and
// flings whoever it meets; rise, dash or block. The times and the damage are those of the 2D game.

import { ABILITY_DAMAGE, perTick } from '../sim/tuning.js';
import { createThrow } from './throwing.rules.js';

export const FIRE_AT = 28, LAST_TICK = 48;
const TYPES_EVERY = 7;

const thrown = createThrow('bill', {
  damage: ABILITY_DAMAGE.super, speed: perTick(34), turn: perTick(1.2), radius: 0.6, launch: perTick(30),
  push: perTick(8), blockstun: 28, guardDamage: 45, rockDamage: 0,
}, { throwAt: FIRE_AT, lastTick: LAST_TICK });

export const timesheet = Object.freeze({
  ...thrown,
  update(cast) {
    if (cast.tick < FIRE_AT && cast.tick % TYPES_EVERY === 0) cast.report('typed');
    return thrown.update(cast);
  },
});

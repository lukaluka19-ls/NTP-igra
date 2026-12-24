// What a signature or super without rules of its own does: one shot, with the damage of its slot.

import { ABILITY_DAMAGE, perTick } from '../sim/tuning.js';
import { createThrow } from './throwing.rules.js';

const TIMES = Object.freeze({ throwAt: 18, lastTick: 36 });

const createStandIn = (name, shot) => createThrow(name, { speed: perTick(24), turn: perTick(1.8), ...shot }, TIMES);

export const STAND_INS = Object.freeze({
  signature: createStandIn('standInShot', { damage: ABILITY_DAMAGE.signature }),
  super: createStandIn('standInSuperShot', { damage: ABILITY_DAMAGE.super, radius: 0.9, launch: perTick(30) }),
});

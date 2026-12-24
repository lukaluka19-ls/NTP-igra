// Super: turns into a horse from the waist down and charges, sending whoever it meets flying. A guard
// takes it and pulls the horse up, and a dash out of its way escapes it. The change, the charge and
// the halt last as in the 2D game.

import { ABILITY_DAMAGE, perTick } from '../sim/tuning.js';
import { createStampede } from './stampede.rules.js';

export const APPEAR_AT = 14, STANCE_TICKS = 28, RUN_TICKS = 48, REST_TICKS = 20;

export const centaur = createStampede({
  appearAt: APPEAR_AT, stance: STANCE_TICKS, run: RUN_TICKS, rest: REST_TICKS,
  speed: perTick(22), turn: perTick(0.7),    // turn in radians
  strideEvery: 9,
  passes: false,
  body: Object.freeze({ rear: 1.3, front: 0.7, height: 1, radius: 0.55 }),    // metres
  blow: Object.freeze({
    damage: ABILITY_DAMAGE.super, launch: perTick(28), chaseable: true,
    push: perTick(10), blockstun: 24, guardDamage: 40,
  }),
  suitsFrom: 3, suitsTo: 14,    // metres between the bodies: the computer's run-up
});

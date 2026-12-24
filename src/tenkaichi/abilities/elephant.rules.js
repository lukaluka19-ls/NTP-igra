// Super: whistles up an elephant and rides it right through the other one, who is left behind seeing
// stars for 3 s; the third blow on them ends that, as with the other dazes, and an elephant that meets
// one who is seeing stars already sends them flying. A guard takes it, though the elephant still goes
// through, and a dash out of its way escapes it. The times and the daze are those of the 2D game.

import { ABILITY_DAMAGE, perTick } from '../sim/tuning.js';
import { createStampede } from './stampede.rules.js';

export const APPEAR_AT = 14, STANCE_TICKS = 30, RUN_TICKS = 70, REST_TICKS = 18;
export const DAZE = 180, DAZE_HITS = 3;

const TRAMPLE = Object.freeze({
  damage: ABILITY_DAMAGE.super, daze: DAZE, dazeHits: DAZE_HITS,
  stun: 40, push: perTick(3), blockstun: 24, guardDamage: 40,
});

export const elephant = createStampede({
  appearAt: APPEAR_AT, stance: STANCE_TICKS, run: RUN_TICKS, rest: REST_TICKS,
  speed: perTick(17), turn: perTick(0.6),    // turn in radians
  strideEvery: 12,
  passes: true,
  body: Object.freeze({ rear: 1.6, front: 1.5, height: 1.2, radius: 0.7 }),    // metres
  blow: TRAMPLE,
  flooring: Object.freeze({ ...TRAMPLE, daze: 0, launch: perTick(26) }),
  suitsFrom: 3, suitsTo: 15,    // metres between the bodies: the computer's run-up
});

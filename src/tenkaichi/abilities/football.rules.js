// Signature: a football kicked at them that stays in play for 5 s and bounces about (sim/ball.js).
// Any punch or kick, by either of the two, sends it back at the other one. It has two hits in it,
// and only the first does damage. The next one kicked takes its place. The times and the length of
// its life are those of the 2D game.

import { ABILITY_DAMAGE, perTick } from '../sim/tuning.js';
import { suitsThrow } from './throwing.rules.js';

export const KICK_AT = 16, LAST_TICK = 34;

export const football = Object.freeze({
  shots: Object.freeze({
    football: Object.freeze({
      bounces: true,
      damage: ABILITY_DAMAGE.signature, hits: 2, laterDamage: 0,
      speed: perTick(22), returnSpeed: perTick(28), radius: 0.3, life: 300,
      ahead: 0.8,            // metres before the feet, where it is kicked from
      gravity: 0.006,        // metres a tick, each tick
      hop: perTick(7),       // the least speed it comes up off the ground with
      keep: 0.75,            // share of its speed left after a bounce
      kickReach: 0.7,        // metres further than a blow reaches a body
      stun: 22, push: perTick(5), blockstun: 20, guardDamage: 25, rockDamage: 0,
    }),
  }),
  suits: sight => {
    const owner = sight.match.fighters.indexOf(sight.me);
    return suitsThrow(sight) && !sight.match.shots.some(shot => shot.name === 'football' && shot.thrower === owner);
  },
  update(cast) {
    if (cast.tick === KICK_AT) cast.shoot('football');
    return cast.tick >= LAST_TICK;
  },
});

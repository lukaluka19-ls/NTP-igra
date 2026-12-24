// The penalty: the ball lies before the caster while they step up, then flies, spinning.

import { aheadOf } from '../sim/body.js';
import { findShot } from '../sim/shots.js';
import { buildBall } from './football.look.js';
import { KICK_AT } from './penalty.rules.js';
import { createPropPool } from './shapes.look.js';

const AHEAD = 0.85;                  // metres before the feet, where it lies and is struck from
const SPIN = 0.4;                    // radians a tick
const STEP_UP = 15, FOLLOW = 18;     // ticks of the kick before and after the foot meets the ball
const POOL = 4;                      // one of each fighter's in the air, and one of each at their feet

function create() {
  const { radius } = findShot('penalty');
  const balls = createPropPool(buildBall(radius), POOL, { roughness: 0.4 });

  function lie({ pos, yaw, stateTicks }) {
    if (stateTicks >= KICK_AT) return;
    const ahead = aheadOf(yaw);
    balls.place(pos.x + ahead.x * AHEAD, pos.y + radius, pos.z + ahead.z * AHEAD, 0, yaw);
  }

  const fly = ({ pos, vel, age }) => balls.place(pos.x, pos.y, pos.z, age * SPIN, Math.atan2(vel.x, vel.z));

  function show({ match, casters }) {
    balls.begin();
    casters.forEach(lie);
    match.shots.filter(shot => shot.name === 'penalty').forEach(fly);
    balls.end();
  }
  return { object: balls.object, show, dispose: balls.dispose };
}

export const penaltyLook = Object.freeze({
  shapes: Object.freeze(['penalty']),
  sounds: Object.freeze({ kicked: 'kickball' }),
  cheer: Object.freeze({ words: 'LEFT OR RIGHT?', voice: 'Left or right?', rate: 1, pitch: 0.8 }),
  pose: ({ stateTicks }) => (stateTicks < KICK_AT - STEP_UP
    ? { clip: 'idle' }
    : { clip: 'kick', from: KICK_AT - STEP_UP, to: KICK_AT + FOLLOW }),
  create,
});

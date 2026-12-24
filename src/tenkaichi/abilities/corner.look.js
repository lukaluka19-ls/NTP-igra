// KORNER: the ball arcs in from the side while the caster waits, then they dive up to meet it head first.

import { aheadOf, rightOf } from '../sim/body.js';
import { findShot } from '../sim/shots.js';
import { HEAD_AT, LEAP_AT } from './corner.rules.js';
import { buildBall } from './football.look.js';
import { createPropPool } from './shapes.look.js';

// metres from the caster's feet: where the corner is taken from, and where the head meets it
const CORNER = Object.freeze({ back: -1, right: 8, up: 4 });
const HEADED = Object.freeze({ ahead: 0.5, up: 2.2 });
const BOW = 1.5;                        // metres the cross rises above the straight line
const LEAP_HEIGHT = 0.9, DIVE_TIP = 0.6;    // metres, radians
const LAND_AT = 2 * HEAD_AT - LEAP_AT;      // so that the head meets the ball at the top
const SPIN = 0.4;                       // radians a tick
const POOL = 4;

// how far into the leap the body is: nothing on the ground, 1 at the top
function measureLeap({ stateTicks }) {
  if (stateTicks <= LEAP_AT || stateTicks >= LAND_AT) return 0;
  return Math.sin((stateTicks - LEAP_AT) / (LAND_AT - LEAP_AT) * Math.PI);
}

function placeCross({ pos, yaw, stateTicks }) {
  const ahead = aheadOf(yaw), right = rightOf(yaw), share = stateTicks / HEAD_AT;
  const along = axis => {
    const from = pos[axis] - ahead[axis] * CORNER.back + right[axis] * CORNER.right;
    const to = pos[axis] + ahead[axis] * HEADED.ahead;
    return from + (to - from) * share;
  };
  const height = CORNER.up + (HEADED.up - CORNER.up) * share + Math.sin(share * Math.PI) * BOW;
  return { x: along('x'), y: pos.y + height, z: along('z') };
}

function create() {
  const balls = createPropPool(buildBall(findShot('header').radius), POOL, { roughness: 0.4 });

  function cross(caster) {
    if (caster.stateTicks >= HEAD_AT) return;
    const { x, y, z } = placeCross(caster);
    balls.place(x, y, z, caster.stateTicks * SPIN, caster.yaw);
  }

  const fly = ({ pos, vel, age }) => balls.place(pos.x, pos.y, pos.z, age * SPIN, Math.atan2(vel.x, vel.z));

  function show({ match, casters }) {
    balls.begin();
    casters.forEach(cross);
    match.shots.filter(shot => shot.name === 'header').forEach(fly);
    balls.end();
  }
  return { object: balls.object, show, dispose: balls.dispose };
}

const pose = ({ stateTicks }) => ({ clip: stateTicks >= LEAP_AT && stateTicks < LAND_AT ? 'fly' : 'idle' });

export const cornerLook = Object.freeze({
  shapes: Object.freeze(['header']),
  sounds: Object.freeze({ kicked: 'kickball', leapt: 'jump', butted: 'kickball' }),
  pose,
  turn: fighter => ({ yaw: 0, pitch: DIVE_TIP * measureLeap(fighter) }),
  mount: fighter => ({ lift: LEAP_HEIGHT * measureLeap(fighter), isLegless: false }),
  create,
});

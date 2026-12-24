// Super: a context window, a cube, closes in on the spot where the other one is. Whoever is still
// inside when it shuts is locked in it while tokens rain down on them; get out before then. A guard up
// towards the caster takes the tokens. The times and the damage are those of the 2D game.

import { STATES } from '../sim/states.js';
import { ABILITY_DAMAGE, BODY_HEIGHT, BODY_RADIUS, perTick } from '../sim/tuning.js';
import { suitsThrow } from './throwing.rules.js';

export const SHUT_AT = 44, DROP_EVERY = 14, DROPS = 5;
export const END_AT = SHUT_AT + DROP_EVERY * (DROPS + 1);
export const MISSED_TICKS = SHUT_AT + 12, LAST_TICK = END_AT + 16;
export const HALF_SIDE = 3;    // metres from the middle of the shut cube to each of its faces

// DROPS showers that only hurt, then one that ends it and throws them
const SHOWER = Object.freeze({ damage: 2.5, graze: true, push: 0, blockstun: 8, guardDamage: 5 });
const DOWNPOUR = Object.freeze({
  damage: ABILITY_DAMAGE.super - DROPS * SHOWER.damage, launch: perTick(24), push: perTick(6), blockstun: 24, guardDamage: 30,
});

const middleOf = ({ x, y, z }) => ({ x, y: y + BODY_HEIGHT / 2, z });

function isInside(pos, cube) {
  const body = middleOf(pos);
  return Math.max(Math.abs(body.x - cube.x), Math.abs(body.y - cube.y), Math.abs(body.z - cube.z)) < HALF_SIDE;
}

// where the feet may be with the whole body inside the cube
function fitFeet({ x, y, z }) {
  const side = HALF_SIDE - BODY_RADIUS;
  return {
    low: { x: x - side, y: y - HALF_SIDE, z: z - side },
    high: { x: x + side, y: y + HALF_SIDE - BODY_HEIGHT, z: z + side },
  };
}

// round the middle of their body, but never into the ground
function aim(cast) {
  const body = middleOf(cast.foe.pos);
  cast.data.cube = { ...body, y: Math.max(HALF_SIDE, body.y) };
  cast.leave({ pos: { ...cast.data.cube }, isCaught: false });
}

function shut(cast) {
  const { cube } = cast.data;
  cast.data.isCaught = !STATES[cast.foe.state].untouchable && isInside(cast.foe.pos, cube);
  cast.report(cast.data.isCaught ? 'windowShut' : 'windowMissed', cube);
}

function rain(cast) {
  const frame = cast.tick - SHUT_AT;
  if (frame === 0 || frame % DROP_EVERY !== 0 || cast.tick > END_AT) return;
  cast.report('tokensRained', cast.foe.pos);
  const blow = cast.tick === END_AT ? DOWNPOUR : SHOWER;
  // the tokens are the caster's, but a perfect block of one does not stun them
  cast.strike({ ...blow, from: { pos: { ...cast.me.pos }, yaw: cast.me.yaw } });
}

export const context = Object.freeze({
  braces: true,
  suits: suitsThrow,
  // for the computer: whether to get out of one that is still closing
  menaces: (cube, { pos }) => cube.age < SHUT_AT && isInside(pos, cube.pos),
  update(cast) {
    if (cast.tick === 1) aim(cast);
    if (cast.tick === SHUT_AT) shut(cast);
    if (cast.data.isCaught) rain(cast);
    return cast.tick >= (cast.data.isCaught ? LAST_TICK : MISSED_TICKS);
  },
  // the window goes with the move, and opens with the last of the rain or when it shuts on nobody
  linger(cast, cube) {
    const move = cast.me.ability;
    if (move?.key !== 'context') return false;
    cube.isCaught = Boolean(move.isCaught);
    // after the bodies have moved, so that they are never seen outside it
    if (cube.isCaught) cast.lockIn(fitFeet(cube.pos));
    return cube.age < (cube.isCaught ? END_AT : SHUT_AT);
  },
});

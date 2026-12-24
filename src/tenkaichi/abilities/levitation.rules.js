// Super: a long wind-up, then the other one is lifted from up to 25 m off and slammed to one side and the
// other. Only a guard as the wind-up ends stops it, or getting out of range before then. The times and
// the damage are those of the 2D game.

import { ABILITY_DAMAGE, BODY_HEIGHT, BODY_RADIUS, perTick } from '../sim/tuning.js';
import { glide, placeBy, suitsGrab, take } from './grabbing.rules.js';

export const TAKE_AT = 40, MISSED_TICKS = TAKE_AT + 30;
export const RANGE = 25;                 // metres between the bodies
const NEAREST = 4;                       // metres: the computer tries it no nearer
const AHEAD = 4, SIDE = 4.5;             // metres: in front of the caster, and to each side of that
const LIFTED = 2.5, SLAMMED = -0.5;      // metres above the caster's feet

const BLOCKED = Object.freeze({
  damage: ABILITY_DAMAGE.super, stun: 24, push: perTick(8), blockstun: 24, guardDamage: 40,
});
const WALL = Object.freeze({ damage: 6 });
const DROP = Object.freeze({ damage: ABILITY_DAMAGE.super - 2 * WALL.damage, launch: perTick(20) });

// the tick by which each leg of the flight ends, where to, and what happens on arrival
export const PATH = Object.freeze([
  { until: 62, right: 0, up: LIFTED },
  { until: 82, right: -SIDE, up: SLAMMED, blow: WALL },
  { until: 110, right: SIDE, up: SLAMMED, blow: WALL },
  { until: 130, right: 0, up: LIFTED, blow: DROP },
].map(Object.freeze));
export const LAST_TICK = PATH.at(-1).until + 14;

// all round: the mind needs no line of sight, so getting behind the caster does not help
function reach(cast) {
  cast.data.isGripping = false;
  const { x, y, z } = cast.me.pos;
  if (cast.touches({ x, y: y + BODY_HEIGHT / 2, z }, RANGE + BODY_RADIUS)) take(cast, BLOCKED);
}

function fly(cast) {
  const leg = PATH.find(({ until }) => cast.tick <= until);
  if (!leg) return;
  const { from } = cast.data;
  const to = placeBy(cast, from, { ahead: AHEAD, right: leg.right, up: leg.up });
  glide(cast, { ...to, y: Math.max(0, to.y) }, leg.until - cast.tick + 1);
  if (cast.tick !== leg.until || !leg.blow) return;
  if (leg.blow === WALL) cast.report('slammed', cast.foe.pos);
  cast.strike(leg.blow);
}

export const levitation = Object.freeze({
  braces: true,
  grips: true,
  suits: suitsGrab(NEAREST, RANGE),
  update(cast) {
    if (cast.tick === TAKE_AT) reach(cast);
    if (cast.isHolding()) fly(cast);
    return cast.tick >= (cast.data.isCaught ? LAST_TICK : MISSED_TICKS);
  },
});

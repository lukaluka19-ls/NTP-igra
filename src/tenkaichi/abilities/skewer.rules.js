// Super: a table rod drops on the spot where the other one stood, height and all, after a warning. Whoever
// is there is caught on it unless they block, spun three times like a foosball man and flung off. The
// times and the damage are those of the 2D game.

import { STATES } from '../sim/states.js';
import { ABILITY_DAMAGE, BODY_HEIGHT, perTick } from '../sim/tuning.js';
import { canBeTaken, glide, take } from './grabbing.rules.js';

export const DROP_AT = 34, FALL_TICKS = 8, MISSED_TICKS = DROP_AT + 24;
export const TURN_TICKS = 15, TURNS = 4;
export const FLING_AT = DROP_AT + TURN_TICKS * TURNS, LAST_TICK = FLING_AT + 20;
export const RAISED = 0.8;         // metres above the spot that the one caught is held
const CATCH = 0.5;                 // metres round the middle of the spot that the rod takes a body in
const SKEWERING = 6;               // ticks to draw them onto it
const MENACE_FROM = 1.5;           // metres: the computer gets away from a mark this near
const SUITS_FROM = 3;              // metres between the bodies: nearer, a blow lands before the rod does
const ROOTED = perTick(1);         // the computer aims it only at one slower than this, or busy

const BLOCKED = Object.freeze({
  damage: ABILITY_DAMAGE.super, stun: 24, push: perTick(8), blockstun: 24, guardDamage: 40,
});
const SPIN = Object.freeze({ damage: 3 });
const FLING = Object.freeze({ damage: ABILITY_DAMAGE.super - (TURNS - 1) * SPIN.damage, launch: perTick(30) });

const middleOf = ({ x, y, z }) => ({ x, y: y + BODY_HEIGHT / 2, z });
const raise = ({ x, y, z }) => ({ x, y: y + RAISED, z });
// one who is busy or all but still stays on the spot long enough to be caught
const isRooted = ({ state, vel }) => !STATES[state].free || Math.hypot(vel.x, vel.y, vel.z) < ROOTED;

// the mark is left as a thing, so that the computer can tell where not to be
function aim(cast) {
  cast.data.spot = { ...cast.foe.pos };
  cast.leave({ pos: { ...cast.data.spot } });
}

function strikeDown(cast) {
  const { spot } = cast.data;
  cast.report('rodDown', spot);
  if (cast.touches(middleOf(spot), CATCH)) take(cast, BLOCKED);
}

function spin(cast) {
  const frame = cast.tick - DROP_AT;
  glide(cast, raise(cast.data.spot), SKEWERING - frame);
  if (cast.tick >= FLING_AT) cast.strike(FLING);
  else if (frame > 0 && frame % TURN_TICKS === 0) {
    cast.report('rodSpun', cast.foe.pos);
    cast.strike(SPIN);
  }
}

export const skewer = Object.freeze({
  braces: true,
  suits: ({ foe, reach }) => reach >= SUITS_FROM && canBeTaken(foe) && isRooted(foe),
  menaces: (mark, { pos }) => Math.hypot(pos.x - mark.pos.x, pos.y - mark.pos.y, pos.z - mark.pos.z) < MENACE_FROM,
  update(cast) {
    if (cast.tick === 1) aim(cast);
    if (cast.tick === DROP_AT) strikeDown(cast);
    if (cast.isHolding()) spin(cast);
    return cast.tick >= (cast.data.isCaught ? LAST_TICK : MISSED_TICKS);
  },
  // the mark is gone once the rod is down, or with the move
  linger: (cast, mark) => mark.age < DROP_AT && cast.me.ability?.key === 'skewer',
});

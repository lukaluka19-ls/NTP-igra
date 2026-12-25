// Super: BEER FLOOD. A barrel drunk, and beer fills the arena to DEPTH for 6 s. Whoever has their feet
// under the surface is drained, the super's damage if they never leave it, and flies and walks slower,
// except the one who poured it, who goes quicker. Above it one is dry. No guard or dodge stops it, and
// the dash is as quick as ever, to get out by. The times and the numbers are those of the 2D game.

import { STATES } from '../sim/states.js';
import { ABILITY_DAMAGE } from '../sim/tuning.js';

export const POUR_AT = 30, LAST_TICK = 48;
export const FLOOD_TICKS = 360, RISE_TICKS = 90, FALL_TICKS = 40;
export const DEPTH = 14;    // metres

const SLOW = 0.45, HASTE = 0.35;    // of the speed, lost by the other one and gained by the caster
const DRAIN = ABILITY_DAMAGE.super / FLOOD_TICKS;
const SUITS_FROM = 4;               // metres between the bodies: nearer, a blow spills the barrel
const SUITS_BELOW = DEPTH / 2;      // metres up: the computer floods only one who has some way to climb

// metres the surface stands at, so many ticks after the pour: up, level, and away again
export const measureLevel = age =>
  DEPTH * Math.max(0, Math.min(1, age / RISE_TICKS, (FLOOD_TICKS + 1 - age) / FALL_TICKS));

const isUnder = ({ age }, { pos }) => pos.y < measureLevel(age);

// a second barrel takes the place of the first
function pour(cast) {
  cast.takeBack();
  cast.leave({});
  cast.report('poured');
}

export const flood = Object.freeze({
  suits: ({ foe, reach }) => foe.pos.y < SUITS_BELOW && (reach >= SUITS_FROM || Boolean(STATES[foe.state].untouchable)),
  // for the computer: whether to climb out of it, while it still stands at its height
  floods: (beer, { pos }) => beer.age <= FLOOD_TICKS - FALL_TICKS && pos.y < DEPTH,
  // what it does to the pace of a fighter, theirs or one of their own, and for how many more ticks
  wade(beer, fighter, isFoe) {
    if (!isUnder(beer, fighter)) return null;
    return { pace: isFoe ? 1 - SLOW : 1 + HASTE, left: FLOOD_TICKS - beer.age };
  },
  update(cast) {
    if (cast.tick === POUR_AT) pour(cast);
    return cast.tick >= LAST_TICK;
  },
  linger(cast, beer) {
    cast.eachFoe(each => { if (isUnder(beer, each.foe)) each.soak(DRAIN); });
    return beer.age < FLOOD_TICKS;
  },
});

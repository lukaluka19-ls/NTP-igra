// Signature: a foosball trap. A mark is left in the air where the other one is, height and all, and
// the caster goes on fighting. Once it is armed, whoever comes into it is launched by a table
// footballer. The times are those of the 2D game. At most MAX_TRAPS wait at once: the oldest goes.

import { STATES } from '../sim/states.js';
import { ABILITY_DAMAGE, BODY_HEIGHT, perTick } from '../sim/tuning.js';

export const PLANT_AT = 14, LAST_TICK = 26;
export const ARM_TICKS = 30, SPRING_TICKS = 18;
export const MAX_TRAPS = 3;
export const TRAP_RADIUS = 0.8;       // metres round its middle that a body sets it off from
const MENACE_FROM = 2.5;              // metres: the computer gets away from one this near
const SUITS_FROM = 4;                 // metres between the bodies: nearer, a blow lands before it is planted
const BELOW = 2;                      // metres: the blow comes from under the trap, so that it pops them up

const POP = Object.freeze({
  damage: ABILITY_DAMAGE.signature, launch: perTick(26), chaseable: true,
  push: perTick(8), blockstun: 24, guardDamage: 30,
});

const middleOf = ({ x, y, z }) => ({ x, y: y + BODY_HEIGHT / 2, z });
const isWaiting = trap => trap.sprung === 0;

const listWaiting = (match, owner) =>
  match.things.filter(thing => thing.key === 'foosball' && thing.owner === owner && isWaiting(thing));

function makeRoom(match, owner) {
  const waiting = listWaiting(match, owner);
  if (waiting.length < MAX_TRAPS) return;
  const [oldest] = waiting;
  match.things = match.things.filter(thing => thing !== oldest);
}

// pos: the feet of whoever it was left for. yaw: away from the caster, the way they are popped.
function plant(cast) {
  const { match, me, foe } = cast;
  makeRoom(match, match.fighters.indexOf(me));
  const yaw = Math.atan2(foe.pos.x - me.pos.x, foe.pos.z - me.pos.z);
  cast.leave({ pos: { ...foe.pos }, yaw, sprung: 0 });
  cast.report('trapSet', foe.pos);
}

function spring(cast, trap) {
  const from = { pos: { ...trap.pos, y: trap.pos.y - BELOW }, yaw: trap.yaw };
  if (trap.sprung > 0 || !cast.strike({ ...POP, from })) return;    // down or flying: it waits for them
  trap.sprung = 1;
  cast.report('trapSprung', trap.pos);
}

export const foosball = Object.freeze({
  suits: ({ match, me, foe, reach }) => {
    const owner = match.fighters.indexOf(me);
    return reach >= SUITS_FROM && !STATES[foe.state].flying && listWaiting(match, owner).length < MAX_TRAPS;
  },
  // for the computer: whether to get away from this one
  menaces: (trap, { pos }) => isWaiting(trap)
    && Math.hypot(pos.x - trap.pos.x, pos.y - trap.pos.y, pos.z - trap.pos.z) < MENACE_FROM,
  update(cast) {
    if (cast.tick === PLANT_AT) plant(cast);
    return cast.tick >= LAST_TICK;
  },
  linger(cast, trap) {
    if (!isWaiting(trap)) trap.sprung++;
    else if (trap.age >= ARM_TICKS) cast.eachFoe(each => { if (each.touches(middleOf(trap.pos), TRAP_RADIUS)) spring(each, trap); });
    return trap.sprung <= SPRING_TICKS;
  },
});

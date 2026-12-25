// Super: a pumpkin drops onto the other one from above and swaps their controls for 6 s. It drifts
// after them only slowly, so it misses one who gets out from under it, and a guard up towards the
// caster takes it. The times and the damage are those of the 2D game.

import { STATES } from '../sim/states.js';
import { ABILITY_DAMAGE, perTick } from '../sim/tuning.js';

export const DROP_AT = 20, LAST_TICK = 40;
export const REVERSED_TICKS = 360;
export const DROP_HEIGHT = 7;             // metres above their feet, where it appears
export const PUMPKIN_RADIUS = 0.6;
const FIRST_SPEED = perTick(6), GRAVITY = 0.006;    // metres a tick, the second each tick
// the most it comes across after them in a tick: just under flying speed, so that it takes a dash to get out
const DRIFT = perTick(8);
const SUITS_FROM = 3;                     // metres between the bodies: nearer, a blow lands before it drops
const MENACE_WITHIN = 2.5;                // metres across: the computer gets out from under one this near

const BLOW = Object.freeze({
  damage: ABILITY_DAMAGE.super, stun: 22, reverse: REVERSED_TICKS, reverseKey: 'pumpkinhead', push: perTick(2), way: 'down',
  blockstun: 24, guardDamage: 40,
});

// from: where the caster stood, which is where its blow comes from
function drop(cast) {
  const { me, foe } = cast;
  const pos = { x: foe.pos.x, y: foe.pos.y + DROP_HEIGHT, z: foe.pos.z };
  cast.leave({
    pos, vel: { x: 0, y: -FIRST_SPEED, z: 0 }, floor: foe.pos.y, from: { pos: { ...me.pos }, yaw: me.yaw },
  });
  cast.report('dropped', pos);
}

function fall({ pos, vel }, target) {
  const x = target.pos.x - pos.x, z = target.pos.z - pos.z;
  const distance = Math.hypot(x, z);
  const share = distance > DRIFT ? DRIFT / distance : 1;
  Object.assign(pos, { x: pos.x + x * share, y: pos.y + vel.y, z: pos.z + z * share });
  Object.assign(vel, { x: x * share, y: vel.y - GRAVITY, z: z * share });
}

export const pumpkinhead = Object.freeze({
  suits: ({ foe, reach }) => {
    const { untouchable, flying } = STATES[foe.state];
    return reach >= SUITS_FROM && foe.reversed === 0 && !untouchable && !flying;
  },
  // for the computer: it comes at them, and whether it is over them
  charges: true,
  menaces: (pumpkin, { pos }) => pumpkin.pos.y > pos.y
    && Math.hypot(pos.x - pumpkin.pos.x, pos.z - pumpkin.pos.z) < MENACE_WITHIN,
  update(cast) {
    if (cast.tick === DROP_AT) drop(cast);
    return cast.tick >= LAST_TICK;
  },
  // false once it has landed, on them or on the ground
  linger(cast, pumpkin) {
    fall(pumpkin, cast.foe);
    const isOnThem = cast.touches(pumpkin.pos, PUMPKIN_RADIUS) && cast.strike({ ...BLOW, from: pumpkin.from });
    if (!isOnThem && pumpkin.pos.y > 0) return true;
    cast.report('splatted', pumpkin.pos);
    return false;
  },
});

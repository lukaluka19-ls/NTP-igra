// Signature: the 200 KG whirlwind. He spins with the barbell for 2.5 s and can be steered at them
// meanwhile. Seven sweeps do 10 in all, if every one of them lands. Nothing stops, pushes or stuns
// him, and he takes half damage. A sweep costs health and does not stagger. The sweeps and their
// times are those of the 2D game.

import { ABILITY_DAMAGE, CHEST_HEIGHT, perTick } from '../sim/tuning.js';
import { STATES } from '../sim/states.js';

export const SWEEPS = 7, SWEEP_EVERY = 20, LAST_TICK = SWEEPS * SWEEP_EVERY + 10;
export const REACH = 1.6;       // metres from his chest to their body
const STEERING = 0.7;           // share of the flying speed he still has
const SUITS_WITHIN = 3;         // metres between the bodies: the computer spins no further off

const SWEEP = Object.freeze({
  damage: ABILITY_DAMAGE.signature / SWEEPS, graze: true, push: perTick(1), blockstun: 8, guardDamage: 5,
});

function sweep(cast) {
  const { pos, yaw } = cast.me;
  cast.report('swung');
  const chest = { x: pos.x, y: pos.y + CHEST_HEIGHT, z: pos.z };
  // from where he is, so that a perfect block only spoils the sweep and does not stun him
  cast.eachFoe(each => { if (each.touches(chest, REACH)) each.strike({ ...SWEEP, from: { pos: { ...pos }, yaw } }); });
}

export const barbell = Object.freeze({
  spins: true,
  control: STEERING,
  suits: ({ foe, reach }) => {
    const { untouchable, flying } = STATES[foe.state];
    return reach <= SUITS_WITHIN && !untouchable && !flying;
  },
  update(cast) {
    if (cast.tick % SWEEP_EVERY === 0 && cast.tick <= SWEEPS * SWEEP_EVERY) sweep(cast);
    return cast.tick >= LAST_TICK;
  },
});

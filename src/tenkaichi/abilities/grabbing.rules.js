// What the supers that take hold of the other one share: taking them, moving them about and whom the
// computer tries it on. The hold itself is sim/casting.js's: it ends with the move, however that ends.

import { STATES } from '../sim/states.js';

// the way the caster faces is kept, to carry them by
function keepHold(cast) {
  const { me, foe, data } = cast;
  Object.assign(data, { isCaught: true, yaw: me.yaw, from: { ...me.pos } });
  cast.report('seized', foe.pos);
}

// takes hold of them, unless their guard takes the blow `guarded` instead. It is settled once both have
// acted; then(isHeld) is told how it went
export function take(cast, guarded, then = () => {}) {
  cast.seize({
    guarded,
    then: outcome => {
      const isHeld = outcome === 'held';
      if (isHeld) keepHold(cast);
      then(isHeld);
    },
  });
}

// a spot so many metres ahead of an anchor, to its right and above the floor, the way the caster faced
export function placeBy({ data: { yaw } }, anchor, { ahead = 0, right = 0, up = 0 }) {
  return {
    x: anchor.x + Math.sin(yaw) * ahead - Math.cos(yaw) * right,
    y: anchor.y + up,
    z: anchor.z + Math.cos(yaw) * ahead + Math.sin(yaw) * right,
  };
}

// carries the one held part of the way there, so that called each tick they arrive after `ticks`
export function glide(cast, to, ticks) {
  const { pos } = cast.foe;
  const share = 1 / Math.max(1, ticks);
  const along = axis => pos[axis] + (to[axis] - pos[axis]) * share;
  cast.carry({ x: along('x'), y: along('y'), z: along('z') });
}

export function canBeTaken(fighter) {
  const { untouchable, flying } = STATES[fighter.state];
  return !untouchable && !flying && !fighter.ability?.spins;
}

// for the computer: they are this far off, in metres between the bodies, and can be taken hold of
export const suitsGrab = (nearest, farthest) => ({ foe, reach }) => reach >= nearest && reach <= farthest && canBeTaken(foe);

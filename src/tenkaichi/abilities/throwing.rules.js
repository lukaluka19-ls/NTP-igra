// What the moves that throw something share.

import { STATES } from '../sim/states.js';

const THROW_FROM = 4;    // metres between the bodies: nearer, a blow lands before the thing has left

// for the computer: there is room to throw, and they can be hit by it
export function suitsThrow({ foe, reach }) {
  const { untouchable, flying } = STATES[foe.state];
  return reach >= THROW_FROM && !untouchable && !flying;
}

// a move that lets one shot go and is over a moment later; name: of the shot, shot: its numbers
export function createThrow(name, shot, { throwAt, lastTick }) {
  return Object.freeze({
    shots: Object.freeze({ [name]: Object.freeze(shot) }),
    suits: suitsThrow,
    update(cast) {
      if (cast.tick === throwAt) cast.shoot(name);
      return cast.tick >= lastTick;
    },
  });
}

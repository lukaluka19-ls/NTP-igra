// What the moves that throw something share.

import { STATES } from '../sim/states.js';

const THROW_FROM = 4;    // metres between the bodies: nearer, a blow lands before the thing has left

// for the computer: there is room to throw, and they can be hit by it
export function suitsThrow({ foe, reach }) {
  const { untouchable, flying } = STATES[foe.state];
  return reach >= THROW_FROM && !untouchable && !flying;
}

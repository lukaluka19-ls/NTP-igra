// What the moves that run at the other one share: they are done phase by phase, a stance and then a
// run that can only turn so fast, so that a dash out of its way escapes it.

import { STATES } from '../sim/states.js';

export function beginPhase(cast, phase) {
  Object.assign(cast.data, { phase, since: cast.tick });
}

// phases: by name, each (cast, ticks into it) that returns true when the move is over; the first is 'stance'
export function runPhase(cast, phases) {
  cast.data.phase ??= 'stance';
  cast.data.since ??= 0;
  return phases[cast.data.phase](cast, cast.tick - cast.data.since);
}

export const takeStance = ({ ticks, speed, turn }) => (cast, passed) => {
  if (passed < ticks) return false;
  beginPhase(cast, 'run');
  Object.assign(cast.data, { rush: speed, rushTurn: turn });
  return false;
};

// until it is near enough, has gone by them or has run long enough; then: the phase that follows
export const runUp = ({ ticks, from, then }) => (cast, passed) => {
  if (passed >= ticks || cast.data.isPast || cast.inReach(from)) beginPhase(cast, then);
  return false;
};

// for the computer: there is room for a run-up, and they can be hit at the end of it
export const suitsRunUp = (nearest, farthest) => ({ foe, reach }) => {
  const { untouchable, flying } = STATES[foe.state];
  return reach >= nearest && reach <= farthest && !untouchable && !flying;
};

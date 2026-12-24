// The flight the 3D scene shows: who is in it, the match, whether it is paused and what has happened
// since it was last drawn. The opponent is a stand-in that stands, faces you and can be hit.

import { IDLE_INPUT } from '../sim/input.js';
import { createMatch, step } from '../sim/match.js';
import { scatterRocks } from '../sim/rocks.js';
import { createCueQueue } from './cues.js';

const DEFAULT_PLAYER = 'djox', OPPONENT = 'rajs';
const SEED = 1;
export const REMATCH_TICKS = 4 * 60;    // after the result, a new match starts by itself

// asked: the fighter key from the address, which may be empty or unknown
export function pickFighters(asked, roster) {
  const find = key => roster.find(character => character.key === key);
  return [find(asked) ?? find(DEFAULT_PLAYER), find(OPPONENT)];
}

const startMatch = (keys, seed) => createMatch({ keys, seed, arena: { rocks: scatterRocks(seed) } });

// pickSeed: called once for every match
export function createFlight(keys, pickSeed = () => SEED) {
  const match = startMatch(keys, pickSeed());
  return {
    keys, pickSeed, match, cues: createCueQueue(match), paused: false,
    tick: 0,          // counts on from match to match
    overTicks: 0,     // since the match had its result
  };
}

function rematch(flight) {
  flight.match = startMatch(flight.keys, flight.pickSeed());
  flight.overTicks = 0;
  flight.cues.startOver(flight.match);
}

// the reader is asked on every tick, also on one where the flight stands still, so that what went
// down meanwhile is not taken for new when it moves on
export function pilotFlight(flight, readInput, isStalled) {
  const input = readInput();
  if (!isStalled) advanceFlight(flight, input);
}

export function advanceFlight(flight, playerInput) {
  if (flight.paused) return;
  step(flight.match, [playerInput, IDLE_INPUT]);
  flight.tick++;
  flight.cues.collect(flight.match);
  if (flight.match.result && ++flight.overTicks >= REMATCH_TICKS) rematch(flight);
}

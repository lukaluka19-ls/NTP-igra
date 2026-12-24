// The flight the 3D scene shows: who is in it, the match, whether it is paused or over and what has
// happened since it was last drawn. The opponent is a stand-in that stands, faces you and can be hit.

import { IDLE_INPUT } from '../sim/input.js';
import { createMatch, step } from '../sim/match.js';
import { scatterRocks } from '../sim/rocks.js';
import { createCueQueue } from './cues.js';

const DEFAULT_PLAYER = 'djox', OPPONENT = 'rajs';
const SEED = 1;
export const END_TICKS = 150;    // after the result, so the last blow is seen, the end screen comes up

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

export const hasEnded = flight => flight.overTicks >= END_TICKS;

// another match between the same two, from the pause or the end screen
export function restartFlight(flight) {
  Object.assign(flight, { match: startMatch(flight.keys, flight.pickSeed()), overTicks: 0, paused: false });
  flight.cues.startOver(flight.match);
}

// the reader is asked on every tick, also on one where the flight stands still, so that what went
// down meanwhile is not taken for new when it moves on
export function pilotFlight(flight, readInput, isStalled, rivalInput) {
  const input = readInput();
  if (!isStalled) advanceFlight(flight, input, rivalInput);
}

// rivalInput: only the benchmark has the opponent do anything
export function advanceFlight(flight, playerInput, rivalInput = IDLE_INPUT) {
  if (flight.paused) return;
  step(flight.match, [playerInput, rivalInput]);
  flight.tick++;
  flight.cues.collect(flight.match);
  if (flight.match.result) flight.overTicks++;
}

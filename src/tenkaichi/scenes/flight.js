// The flight the 3D scene shows: who is in it, the match, who plays the opponent, whether it is paused
// or over and what has happened since it was last drawn.

import { createCpu } from '../sim/cpu.js';
import { createDummy } from '../sim/dummy.js';
import { createMatch, step } from '../sim/match.js';
import { scatterRocks } from '../sim/rocks.js';
import { MAX_HEALTH } from '../sim/tuning.js';
import { createCueQueue } from './cues.js';

const DEFAULT_PLAYER = 'djox', OPPONENT = 'rajs';
const SEED = 1;
export const END_TICKS = 150;    // after the result, so the last blow is seen, the end screen comes up

// asked: the keys [you, opponent], each of which may be missing or unknown. roster: who can be played
export function pickFighters([player, opponent], roster) {
  const find = key => roster.find(character => character.key === key);
  return [find(player) ?? find(DEFAULT_PLAYER), find(opponent) ?? find(OPPONENT)];
}

// a match and the computer that plays in it, both from the same new seed
function startMatch(keys, seed, isTraining) {
  const match = createMatch({ keys, seed, isTraining, arena: { rocks: scatterRocks(seed) } });
  return { match, rival: createDummy(createCpu(seed)) };
}

// pickSeed: called once for every match. opponent: what they do outside training, 'fight' or 'stand'
export function createFlight(keys, pickSeed = () => SEED, { isTraining = false, opponent = 'fight' } = {}) {
  const started = startMatch(keys, pickSeed(), isTraining);
  return {
    keys, pickSeed, ...started, cues: createCueQueue(started.match), paused: false,
    opponent,
    dummy: 'stand',   // what they do in training
    tick: 0,          // counts on from match to match
    overTicks: 0,     // since the match had its result
  };
}

export const hasEnded = flight => flight.overTicks >= END_TICKS;

// another match between the same two, from the pause or the end screen
export function restartFlight(flight, isTraining = flight.match.isTraining) {
  Object.assign(flight, startMatch(flight.keys, flight.pickSeed(), isTraining), { overTicks: 0, paused: false });
  flight.cues.startOver(flight.match);
}

// from the pause screen: a match of the other kind, which waits for Resume
export function switchTraining(flight, isTraining) {
  restartFlight(flight, isTraining);
  flight.paused = true;
}

// how much of their health the worse off has left, for the music; nobody is in danger once it is over
export const measureLowestShare = ({ result, fighters }) =>
  (result ? 1 : Math.min(...fighters.map(fighter => fighter.health)) / MAX_HEALTH);

const askRival = ({ match, rival, opponent, dummy }) => rival(match, 1, match.isTraining ? dummy : opponent);

// the reader is asked on every tick, also on one where the flight stands still, so that what went
// down meanwhile is not taken for new when it moves on
export function pilotFlight(flight, readInput, isStalled, rivalInput) {
  const input = readInput();
  if (!isStalled) advanceFlight(flight, input, rivalInput);
}

// rivalInput: what the benchmark's script asks of the opponent, in place of the computer
export function advanceFlight(flight, playerInput, rivalInput) {
  if (flight.paused) return;
  step(flight.match, [playerInput, rivalInput ?? askRival(flight)]);
  flight.tick++;
  flight.cues.collect(flight.match);
  if (flight.match.result) flight.overTicks++;
}

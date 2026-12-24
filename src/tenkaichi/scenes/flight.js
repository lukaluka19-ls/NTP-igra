// The flight the 3D scene shows: who is in it, the match, who plays the opponent, whether it is still
// in its entrance, paused or over, and what has happened since it was last drawn.

import { createCpu } from '../sim/cpu.js';
import { createDummy } from '../sim/dummy.js';
import { createMatch, step } from '../sim/match.js';
import { scatterRocks } from '../sim/rocks.js';
import { MAX_HEALTH } from '../sim/tuning.js';
import { createCueQueue } from './cues.js';

const DEFAULT_PLAYER = 'djox', OPPONENT = 'rajs';
const SEED = 1;
export const END_TICKS = 150;    // after the result, so the last blow is seen, the end screen comes up
export const INTRO_TICKS = 120;  // the entrance, before the first match of a flight moves
const ENTRANTS = Object.freeze([1, 0]);    // the opponent steps up first, then you

// asked: the keys [you, opponent], each of which may be missing or unknown. roster: who can be played
export function pickFighters([player, opponent], roster) {
  const find = key => roster.find(character => character.key === key);
  return [find(player) ?? find(DEFAULT_PLAYER), find(opponent) ?? find(OPPONENT)];
}

// for the sim, which does not read the roster: the keys of each one's moves
export const listAbilities = characters => characters.map(({ signature, superAbility }) => ({ signature, super: superAbility }));

// a match and the computer that plays in it, both from the same new seed
function startMatch(keys, seed, isTraining, abilities) {
  const match = createMatch({ keys, seed, isTraining, abilities, arena: { rocks: scatterRocks(seed) } });
  return { match, rival: createDummy(createCpu(seed)) };
}

// pickSeed: called once for every match. opponent: what they do outside training, 'fight' or 'stand'
export function createFlight(keys, pickSeed = () => SEED, { isTraining = false, opponent = 'fight', abilities } = {}) {
  const started = startMatch(keys, pickSeed(), isTraining, abilities);
  return {
    keys, abilities, pickSeed, ...started, cues: createCueQueue(started.match), paused: false,
    opponent,
    dummy: 'stand',   // what they do in training
    tick: 0,          // counts on from match to match
    introTicks: 0,    // left of the entrance, while which the match stands
    overTicks: 0,     // since the match had its result
  };
}

// a flight as the scene starts one: with an entrance, except for the benchmark
export function openFlight(keys, pickSeed, { isTraining, isBench, abilities }) {
  const flight = createFlight(keys, pickSeed, { isTraining, abilities });
  flight.introTicks = isBench ? 0 : INTRO_TICKS;
  return flight;
}

// whose turn it is in the entrance and how far through it, from 0 towards 1; null once it is over
export function readEntrance({ introTicks }) {
  if (introTicks === 0) return null;
  const turnTicks = INTRO_TICKS / ENTRANTS.length;
  const passed = INTRO_TICKS - introTicks;
  return { index: ENTRANTS[Math.floor(passed / turnTicks)], share: (passed % turnTicks) / turnTicks };
}

export const hasEnded = flight => flight.overTicks >= END_TICKS;

// another match between the same two, from the pause or the end screen
export function restartFlight(flight, isTraining = flight.match.isTraining) {
  const fresh = startMatch(flight.keys, flight.pickSeed(), isTraining, flight.abilities);
  Object.assign(flight, fresh, { introTicks: 0, overTicks: 0, paused: false });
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
// rivalInput: what the benchmark's script asks of the opponent; isSkipAsked: a button that skips the
// entrance went down
export function pilotFlight(flight, readInput, isStalled, { rivalInput, isSkipAsked = false } = {}) {
  const input = readInput();
  if (isStalled) return;
  advanceFlight(flight, input, rivalInput);
  // after the tick, so that the press that skips is not one of the match's
  if (isSkipAsked) skipEntrance(flight);
}

// a tick of the entrance: the clock of the flight runs on, so that the bodies move, the match does not
function passEntrance(flight) {
  flight.introTicks--;
  flight.tick++;
}

function skipEntrance(flight) {
  if (!flight.paused) flight.introTicks = 0;
}

// rivalInput: what the benchmark's script asks of the opponent, in place of the computer
export function advanceFlight(flight, playerInput, rivalInput) {
  if (flight.paused) return;
  if (flight.introTicks > 0) {
    passEntrance(flight);
    return;
  }
  step(flight.match, [playerInput, rivalInput ?? askRival(flight)]);
  flight.tick++;
  flight.cues.collect(flight.match);
  if (flight.match.result) flight.overTicks++;
}

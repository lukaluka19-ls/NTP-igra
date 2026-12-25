// The ending seen again: the match is made anew from its seed and fed, tick by tick, what the fighters
// asked for the first time, which brings it out the same. Only the last few seconds are shown, slowly.

import { IDLE_INPUT } from '../sim/input.js';
import { createMatch, step } from '../sim/match.js';
import { scatterRocks } from '../sim/rocks.js';
import { createCueQueue } from './cues.js';

export const REPLAY_BEFORE_TICKS = 180;    // of the match, ahead of its result
export const REPLAY_AFTER_TICKS = 90;      // and after it
export const REPLAY_SLOWNESS = 2;          // ticks of the page to one of the match

export const createSeededMatch = ({ keys, abilities, isTraining = false }, seed) =>
  createMatch({ keys, seed, isTraining, abilities, arena: { rocks: scatterRocks(seed) } });

// inputs: of every tick of the match up to its result, one for each fighter, at the index of the tick
export const createTape = seed => ({ seed, inputs: [] });

// training has no result, so no ending to be seen again, and its tape would only grow
export function recordTape(tape, match, inputs) {
  if (!match.isTraining && !match.result) tape.inputs.push(inputs);    // after the result nothing asked for counts
}

export const stepFromTape = (match, { inputs }) => step(match, inputs[match.tick] ?? match.fighters.map(() => IDLE_INPUT));

// lineUp: { keys, abilities } of the match; tick: of the flight, for the replay to count on from; finale: the
// indexes of the two it ended between, whom the camera is on
export function createReplay(lineUp, tape, tick, finale = [0, 1]) {
  const match = createSeededMatch(lineUp, tape.seed);
  const start = Math.max(0, tape.inputs.length - REPLAY_BEFORE_TICKS);
  while (match.tick < start) stepFromTape(match, tape);
  const cues = createCueQueue(match);
  cues.startOver(match);    // the views begin afresh
  return { match, tape, cues, tick, finale, age: 0, introTicks: 0, overTicks: 0, end: tape.inputs.length + REPLAY_AFTER_TICKS };
}

export function advanceReplay(replay) {
  replay.age++;
  if (replay.age % REPLAY_SLOWNESS !== 0) return;
  stepFromTape(replay.match, replay.tape);
  replay.tick++;
  replay.cues.collect(replay.match);
  if (replay.match.result) replay.overTicks++;
}

export const isReplayOver = ({ match, end }) => match.tick >= end;

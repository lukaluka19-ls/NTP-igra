// The flight the 3D scene shows: who is in it, the match, who plays the others, whether it is still
// in its entrance, paused or over, its ending being seen again, and what has happened since it was last drawn.

import { createCpu } from '../sim/cpu.js';
import { createDummy } from '../sim/dummy.js';
import { IDLE_INPUT } from '../sim/input.js';
import { step } from '../sim/match.js';
import { isOut, listTeams, pickChampion, pickFoeIndex } from '../sim/teams.js';
import { MAX_HEALTH } from '../sim/tuning.js';
import { createCueQueue } from './cues.js';
import { advanceReplay, createReplay, createSeededMatch, createTape, isReplayOver, recordTape } from './replay.js';
import { pickTalk } from './talk.js';

const DEFAULT_PLAYER = 'djox', OPPONENT = 'rajs';
const SEED = 1;
export const END_TICKS = 150;    // after the result, so the last blow is seen, the end screen comes up
export const INTRO_TICKS = 300;  // the entrance, before the first match of a flight moves: time to read a line each
export const TURN_TICKS = INTRO_TICKS / 2;    // of it, for each side
const ENTERING_SIDES = Object.freeze([1, 0]);    // the others step up first, then yours, unless your line opens the talk

// asked: the keys of all who fight, one side after the other, each of which may be missing or unknown.
// roster: who can be played. In place of a missing one comes the first of the roster not in it yet
export function pickFighters(asked, roster) {
  const find = key => roster.find(character => character.key === key);
  const usual = { 0: find(DEFAULT_PLAYER), [asked.length / 2]: find(OPPONENT) };
  const known = asked.map((key, i) => find(key) ?? usual[i] ?? null);
  return known.reduce((picked, character) => {
    const spare = roster.find(each => !known.includes(each) && !picked.includes(each)) ?? roster[0];
    return [...picked, character ?? spare];
  }, []);
}

// for the sim, which does not read the roster: the keys of each one's moves
export const listAbilities = characters => characters.map(({ signature, superAbility }) => ({ signature, super: superAbility }));

// a match and the computers that play in it, one for each fighter, all from the same new seed
function startMatch(keys, seed, isTraining, abilities) {
  const match = createSeededMatch({ keys, abilities, isTraining }, seed);
  const cpus = keys.map((_, i) => createDummy(createCpu(seed + i - 1)));
  return { match, cpus, tape: createTape(seed), replay: null };
}

// pickSeed: called once for every match; link: to the other players of an online match (online/matchLink.js)
export function createFlight(keys, pickSeed = () => SEED, { isTraining = false, abilities, link = null } = {}) {
  const started = startMatch(keys, pickSeed(), isTraining, abilities);
  return {
    keys, abilities, pickSeed, link, own: link?.own ?? 0, ...started, cues: createCueQueue(started.match), paused: false,
    dummy: 'stand',   // what they do in training
    tick: 0,          // counts on from match to match
    introTicks: 0,    // left of the entrance, while which the match stands
    overTicks: 0,     // since the match had its result
    finale: [0, 1],   // the indexes of the two it ended between, once it is over
  };
}

// a flight as the scene starts one: with an entrance, except for the benchmark and an online rematch
export function openFlight(keys, pickSeed, { isTraining, isBench, abilities, link = null }) {
  const flight = createFlight(keys, pickSeed, { isTraining, abilities, link });
  flight.introTicks = isBench || link?.start.hasEntrance === false ? 0 : INTRO_TICKS;
  flight.talk = pickTalk(keys, flight.tape.seed);
  return flight;
}

// which side has its turn in the entrance, as the indexes of all on it, with index the first of them, who
// speaks for it; how far through the turn it is, from 0 towards 1, and what they say, if anything. null once it is over
export function readEntrance({ introTicks, talk = [], keys }) {
  if (introTicks === 0) return null;
  const sides = talk.length === ENTERING_SIDES.length ? talk.map(line => line.side) : ENTERING_SIDES;
  const passed = INTRO_TICKS - introTicks, size = keys.length / 2;
  const turn = Math.floor(passed / TURN_TICKS);
  const index = sides[turn] * size;
  const entrants = Array.from({ length: size }, (_, i) => index + i);
  return { index, entrants, share: (passed % TURN_TICKS) / TURN_TICKS, line: talk[turn] ?? null };
}

// the ending of the match just played, to be seen again
export function watchEnding(flight) {
  flight.replay = createReplay(flight, flight.tape, flight.tick, flight.finale);
}

// back to the match as it ended, whose views are to begin afresh
function endReplay(flight) {
  flight.tick = flight.replay.tick;
  flight.replay = null;
  flight.cues.refresh();
}

// a tick of the replay, which a press ends
function passReplay(flight, isSkipAsked) {
  advanceReplay(flight.replay);
  if (isSkipAsked || isReplayOver(flight.replay)) endReplay(flight);
}

export const hasEnded = flight => flight.overTicks >= END_TICKS;

// another match between the same ones, from the pause or the end screen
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

const measureShare = side => side.reduce((sum, { health }) => sum + health, 0) / (side.length * MAX_HEALTH);

// how much of its health the side that is worse off has left, for the music; nobody is in danger once it is over
export const measureLowestShare = match => (match.result ? 1 : Math.min(...listTeams(match).map(measureShare)));

// The two the match has just ended between: whoever has fallen on its last tick with whoever struck them last,
// or, when the time is up, the one who stands for the winners with whom they were up against
function pickFinale(match) {
  const { fighters, result } = match;
  const champion = pickChampion(match) ?? 0;
  const fallen = fighters.findIndex(fighter => isOut(fighter) && fighter.stateTicks === 0);
  const pair = result.by !== 'ko' || fallen < 0 ? [champion, pickFoeIndex(fighters[champion])]
    : [fallen, fighters[fallen].juggle.by.at(-1) ?? fighters[fallen].target];
  return pair.sort((a, b) => a - b);
}

const askCpu = ({ match, cpus, dummy }, i) => cpus[i](match, i, match.isTraining ? dummy : 'fight');

// all but the first, who is the player when it is not an online match
const listOthers = ({ fighters }) => fighters.slice(1).map((_, i) => i + 1);

// what everyone asks for in the next tick, or null while an online match waits for somebody's. Once there is a
// result nothing asked for counts, so each machine sees the end out by itself.
function gatherInputs(flight, playerInput, rivalInput) {
  const { link, match, paused } = flight;
  if (!link) return [playerInput, ...listOthers(match).map(i => rivalInput ?? askCpu(flight, i))];
  if (match.result) return match.fighters.map(() => IDLE_INPUT);
  const asked = link.exchange(paused ? IDLE_INPUT : playerInput);
  return asked && asked.map((input, i) => input ?? askCpu(flight, i));
}

// the reader is asked on every tick, also on one where the flight stands still, so that what went
// down meanwhile is not taken for new when it moves on
// rivalInput: what the benchmark's script asks of the opponent; isSkipAsked: a button that skips the
// entrance or the replay went down
export function pilotFlight(flight, readInput, isStalled, { rivalInput, isSkipAsked = false } = {}) {
  const input = readInput();
  if (isStalled) return;
  if (flight.replay) {
    passReplay(flight, isSkipAsked);
    return;
  }
  advanceFlight(flight, input, rivalInput);
  // after the tick, so that the press that skips is not one of the match's
  if (isSkipAsked && !flight.link) skipEntrance(flight);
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
  if (flight.paused && !flight.link) return;    // an online match goes on under the pause dialog
  if (flight.introTicks > 0) {
    passEntrance(flight);
    return;
  }
  const inputs = gatherInputs(flight, playerInput, rivalInput);
  if (!inputs) return;
  recordTape(flight.tape, flight.match, inputs);
  step(flight.match, inputs);
  flight.tick++;
  if (flight.link && !flight.match.result) flight.link.check(flight.match);
  flight.cues.collect(flight.match);
  if (!flight.match.result) return;
  if (flight.overTicks === 0) flight.finale = pickFinale(flight.match);
  flight.overTicks++;
}

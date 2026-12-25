// The whole 3D fight as plain data, moved on one 1/60 s tick at a time. events lists what happened
// in the last tick, for whoever draws and plays it; result stays null until the fight is over.
// shots are the orbs in the air, things what a move has left behind (see casting.js), clash the tug-of-war of
// two charged shots, or null (see clash.js); fighters are one, two or three a side (see teams.js). arena.rocks keeps the broken ones too, at no health.

import { act, noteButtons } from './actions.js';
import { cure, feelInput, wearAilments } from './ailments.js';
import { isInFront, measureReach } from './body.js';
import { advanceClash, endClash, startClash } from './clash.js';
import { createPending, freeHeld, lingerThings, settleGrabs, wadeAll } from './casting.js';
import { createFighter, endCombo, endJuggle, enter } from './fighter.js';
import { canBeHit, dropDead, findBlows, landBlows, report, strikeBody } from './hits.js';
import { IDLE_INPUT } from './input.js';
import { accelerate, coast, face, fly, home, keepHeading, rush, separate, steer, storeVelocity } from './movement.js';
import { MOVES, isOpener } from './moves.js';
import { copyRocks } from './rocks.js';
import { moveShots, spawnShots } from './shots.js';
import { findShoves, landShoves, ringShoves } from './shove.js';
import { STATES } from './states.js';
import { foeOf, isOut, listFoes, listTeams, pairUp, retargetAll } from './teams.js';
import { advanceThrows, findThrows, landThrows } from './throw.js';
import { practise } from './training.js';
import {
  ARENA_RADIUS, CEILING, CHASE_SPEED, DOOM_TICK_EVERY, DOOM_WARNING, GUARD_REFILL, MATCH_TICKS, MAX_GUARD, START_GAP,
  THROW_PRESS_WINDOW,
} from './tuning.js';

const SIDE_GAP = 3;    // metres between two of a side as they start

// one side in a row, each across from one of the other side and locked on to them
function lineUp(keys, abilities) {
  const size = keys.length / 2;
  return keys.map((key, i) => {
    const team = i < size ? 0 : 1, place = i % size;
    const x = (place - (size - 1) / 2) * SIDE_GAP;
    const [z, yaw] = team === 0 ? [-START_GAP / 2, 0] : [START_GAP / 2, Math.PI];
    return createFighter(key, z, yaw, abilities[i], { x, team, target: (i + size) % keys.length });
  });
}

// keys: the fighters, the first half of them against the other half. abilities: for each of them
// { signature, super }, the keys of their moves, as the caller's roster has them
export function createMatch({ keys, seed, arena = {}, isTraining = false, abilities = [] }) {
  const { radius = ARENA_RADIUS, ceiling = CEILING, rocks = [] } = arena;
  return {
    tick: 0, seed, isTraining, arena: { radius, ceiling, rocks: copyRocks(rocks) }, fighters: lineUp(keys, abilities),
    shots: [], things: [], clash: null, timeLeft: MATCH_TICKS, result: null, events: [],
  };
}

export function step(match, inputs) {
  match.events = [];
  if (match.result) settle(match);
  else fight(match, inputs);
  match.tick++;
}

function advanceTimers(fighter) {
  fighter.stateTicks++;
  if (fighter.attack) fighter.attack.tick++;
  if (fighter.stun > 0) fighter.stun--;
}

// what outlasts the state they were in when it began
function wearOff(fighter, tick) {
  wearAilments(fighter, tick);
  if (fighter.dazeWait > 0 && !STATES[fighter.state].helpless) fighter.dazeWait--;
  if (fighter.boost && --fighter.boost.ticks === 0) fighter.boost = null;
}

const isAtMercy = fighter => Boolean(STATES[fighter.state].helpless) && !isOut(fighter);

// a combo, and the chases in it, are over once nobody it has hit, nor the target, is without control any more
function forgetCombo(match, fighter, i) {
  const target = foeOf(match, fighter);
  const goesOn = listFoes(match, fighter).some(foe => isAtMercy(foe) && (foe === target || foe.juggle.by.includes(i)));
  if (!goesOn) endCombo(fighter);
}

function forgetCombos(match) {
  match.fighters.forEach((fighter, i) => forgetCombo(match, fighter, i));
  match.fighters.filter(fighter => !isAtMercy(fighter)).forEach(endJuggle);
}

// The grabs and blows of the moves are settled once all have acted, so that two on the same tick trade,
// and after the combos that are over have been forgotten, so that such a blow begins the next one. The
// grabs go first: a blow of the one who is taken lands all the same. Returns what settleGrabs does
function actAll(match, inputs) {
  const pairs = pairUp(match), pending = createPending();
  const before = match.fighters.map(({ state }) => ({ state }));    // for what must not depend on who acts first
  pairs.forEach(([fighter, opponent], i) => act(match, fighter, opponent, inputs[i], pending, before[match.fighters.indexOf(opponent)]));
  forgetCombos(match);
  const cutOff = settleGrabs(match, pending.grabs);
  pending.blows.forEach(blow => strikeBody(match, ...blow));
  return cutOff;
}

// the stick as far as the state lets it through; a dash only when it lets all of it through
function limitInput(fighter, input) {
  const control = fighter.ability?.control ?? STATES[fighter.state].control;
  if (control === 1) return input;
  return { ...IDLE_INPUT, x: input.x * control, y: input.y * control, z: input.z * control };
}

// while a blow can still turn into a throw it stays put, or the throw would reach further than it should
const mayBecomeThrow = attack => isOpener(attack) && attack.tick < THROW_PRESS_WINDOW;

// a blow that is still to land closes in on a body in front and near enough
function canLunge(fighter, opponent) {
  const { attack } = fighter;
  const blow = MOVES[attack.name];
  const isComing = !attack.hasHit && !mayBecomeThrow(attack) && attack.tick < blow.startup + blow.active;
  const isNear = measureReach(fighter, opponent) <= blow.lunge;
  return isComing && isNear && canBeHit(opponent, blow) && isInFront(fighter, opponent);
}

// how a body moves, apart from steering and being thrown
const DRIVES = Object.freeze({
  chase: (fighter, opponent, arena) => home(fighter, opponent, CHASE_SPEED, arena),
  lunge: (fighter, opponent, arena) => home(fighter, opponent, MOVES[fighter.attack.name].lungeSpeed, arena),
  rush,
});

// pilot, thrown, held, chase, lunge or rush; a blow that cannot close in is steered to a stop
function pickDrive(fighter, opponent) {
  const { motion } = STATES[fighter.state];
  if (motion === 'cast') return fighter.ability.rush > 0 ? 'rush' : 'pilot';
  if (motion !== 'strike') return motion;
  return canLunge(fighter, opponent) ? 'lunge' : 'pilot';
}

// everyone still in it keeps out of everyone else
function separateAll(fighters, arena) {
  const standing = fighters.filter(fighter => !isOut(fighter));
  standing.forEach((first, i) => standing.slice(i + 1).forEach(second => separate(first, second, arena)));
}

function move(match, inputs) {
  const { fighters, arena } = match;
  const pairs = pairUp(match);
  const stick = fighters.map((fighter, i) => limitInput(fighter, inputs[i]));
  const drives = pairs.map(([fighter, opponent]) => pickDrive(fighter, opponent));
  pairs.forEach(([fighter, opponent], i) => steer(fighter, opponent, stick[i]));
  wadeAll(match);
  const velocities = pairs.map(([fighter, opponent], i) =>
    (drives[i] === 'pilot' ? accelerate(fighter, opponent, stick[i]) : null));

  fighters.forEach((fighter, i) => { if (drives[i] === 'thrown') coast(fighter, match); });
  // one after the other: each circles where the other is now, so the gap holds when both circle
  pairs.forEach(([fighter, opponent], i) => { if (velocities[i]) fly(fighter, opponent, velocities[i], arena); });
  pairs.forEach(([fighter, opponent], i) => DRIVES[drives[i]]?.(fighter, opponent, arena));
  separateAll(fighters, arena);

  pairs.forEach(([fighter, opponent]) => { if (STATES[fighter.state].turns) face(fighter, opponent); });
  fighters.forEach(keepHeading);
  fighters.forEach((fighter, i) => { if (velocities[i]) storeVelocity(fighter, velocities[i]); });
}

function pickMovement({ pos, vel }, input) {
  const isMoving = Math.hypot(vel.x, vel.y, vel.z) > 0;
  if (input.dash && isMoving) return 'dash';
  if (pos.y > 0) return isMoving ? 'fly' : 'hover';
  return isMoving ? 'run' : 'idle';
}

function nameMovement(fighter, input) {
  if (!STATES[fighter.state].free) return;
  const state = pickMovement(fighter, input);
  if (state !== fighter.state) enter(fighter, state);
}

function refillGuard(fighter, input) {
  if (input.block || STATES[fighter.state].blocks) return;
  fighter.guard = Math.min(MAX_GUARD, fighter.guard + GUARD_REFILL);
}

// one with a time to win in ticks down its last seconds, and drops dead when it is up
function countDown(match, fighter) {
  if (fighter.doom === 0) return false;
  fighter.doom--;
  if (fighter.doom > 0 && fighter.doom <= DOOM_WARNING && fighter.doom % DOOM_TICK_EVERY === 0) report(match, 'doomTick', fighter);
  return fighter.doom === 0;
}

// after the blows of the tick, so that a knockout on the last one of them still wins
const isBeaten = team => team.every(isOut);

function countDooms(match) {
  const due = match.fighters.filter(fighter => countDown(match, fighter));
  const isWon = listTeams(match).some(isBeaten);
  if (!isWon) due.forEach(fighter => dropDead(match, fighter));
}

const sumHealth = team => team.reduce((sum, { health }) => sum + health, 0);

// the side with more health left, or null for a draw
function pickWinner(teams) {
  const [first, second] = teams.map(sumHealth);
  if (first === second) return null;
  return first > second ? 0 : 1;
}

function judge(match) {
  match.timeLeft--;
  const teams = listTeams(match);
  const isKnockedOut = teams.some(isBeaten);
  if (!isKnockedOut && match.timeLeft > 0) return;
  match.result = { winner: pickWinner(teams), by: isKnockedOut ? 'ko' : 'time' };
  match.shots = [];
  match.things = [];
  endClash(match);
  match.fighters.forEach(cure);
  freeHeld(match);
}

function fight(match, inputs) {
  const { fighters } = match;
  retargetAll(match, inputs);
  fighters.forEach((fighter, i) => {
    noteButtons(match.tick, fighter, inputs[i]);
    advanceTimers(fighter);
    wearOff(fighter, match.tick);
  });
  const felt = fighters.map((fighter, i) => feelInput(fighter, inputs[i]));
  const cutOff = actAll(match, felt);
  advanceThrows(match, felt);
  advanceClash(match, felt);
  move(match, felt);
  const shoves = findShoves(match);    // before the blows land, so that the two of a tick trade
  landBlows(match, findBlows(match, cutOff));
  landShoves(match, shoves);
  landThrows(match, findThrows(match));    // after the blows, so that a blow beats a throw
  ringShoves(match);
  spawnShots(match);
  startClash(match);
  moveShots(match);
  lingerThings(match);
  countDooms(match);
  fighters.filter(isOut).forEach(cure);
  freeHeld(match);
  fighters.forEach((fighter, i) => {
    nameMovement(fighter, felt[i]);
    refillGuard(fighter, felt[i]);
  });
  if (match.isTraining) practise(match);
  else judge(match);
}

// after the end only thrown bodies still move, until they lie on the ground or a rock
const isStill = ({ pos, vel }) => pos.y === 0 && vel.x === 0 && vel.y === 0 && vel.z === 0;

function settleBody(fighter, match) {
  const isLyingOut = fighter.state === 'ko' && isStill(fighter);
  if (STATES[fighter.state].motion !== 'thrown' || isLyingOut) return;
  fighter.stateTicks++;
  const isHeldUp = coast(fighter, match);
  if (!isHeldUp || fighter.state === 'ko') return;
  enter(fighter, 'down');
  Object.assign(fighter.vel, { x: 0, y: 0, z: 0 });
}

function settle(match) {
  match.fighters.forEach(fighter => settleBody(fighter, match));
}

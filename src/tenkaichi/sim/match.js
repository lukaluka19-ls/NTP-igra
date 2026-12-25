// The whole 3D fight as plain data, moved on one 1/60 s tick at a time. events lists what happened
// in the last tick, for whoever draws and plays it; result stays null until the fight is over.
// shots are the orbs in the air, things what a move has left behind (see casting.js), clash the tug-of-war of
// two charged shots, or null (see clash.js); arena.rocks keeps the broken ones too, at no health.

import { act, noteButtons } from './actions.js';
import { cure, feelInput, wearAilments } from './ailments.js';
import { isInFront, measureReach } from './body.js';
import { advanceClash, endClash, startClash } from './clash.js';
import { createPending, freeHeld, lingerThings, settleGrabs, wadeAll } from './casting.js';
import { createFighter, endCombo, enter } from './fighter.js';
import { canBeHit, dropDead, findBlows, landBlows, report, strikeBody } from './hits.js';
import { IDLE_INPUT } from './input.js';
import { accelerate, coast, face, fly, home, keepHeading, rush, separate, steer, storeVelocity } from './movement.js';
import { MOVES, isOpener } from './moves.js';
import { copyRocks } from './rocks.js';
import { moveShots, spawnShots } from './shots.js';
import { findShoves, landShoves, ringShoves } from './shove.js';
import { STATES } from './states.js';
import { advanceThrows, findThrows, landThrows } from './throw.js';
import { practise } from './training.js';
import {
  ARENA_RADIUS, CEILING, CHASE_SPEED, DOOM_TICK_EVERY, DOOM_WARNING, GUARD_REFILL, MATCH_TICKS, MAX_GUARD, START_GAP,
  THROW_PRESS_WINDOW,
} from './tuning.js';

// abilities: for each fighter { signature, super }, the keys of their moves, as the caller's roster has them
export function createMatch({ keys, seed, arena = {}, isTraining = false, abilities = [] }) {
  const [firstKey, secondKey] = keys;
  const { radius = ARENA_RADIUS, ceiling = CEILING, rocks = [] } = arena;
  const first = createFighter(firstKey, -START_GAP / 2, 0, abilities[0]);
  const second = createFighter(secondKey, START_GAP / 2, Math.PI, abilities[1]);
  return {
    tick: 0, seed, isTraining, arena: { radius, ceiling, rocks: copyRocks(rocks) }, fighters: [first, second],
    shots: [], things: [], clash: null, timeLeft: MATCH_TICKS, result: null, events: [],
  };
}

export function step(match, inputs) {
  match.events = [];
  if (match.result) settle(match);
  else fight(match, inputs);
  match.tick++;
}

const pairUp = ([first, second]) => [[first, second], [second, first]];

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

// a combo, and the chases in it, are over once the other one has control again
function forgetCombo([fighter, opponent]) {
  if (!STATES[opponent.state].helpless) endCombo(fighter);
}

// The grabs and blows of the moves are settled once both have acted, so that two on the same tick trade,
// and after the combos that are over have been forgotten, so that such a blow begins the next one. The
// grabs go first: a blow of the one who is taken lands all the same. Returns what settleGrabs does
function actBoth(match, inputs) {
  const pairs = pairUp(match.fighters), pending = createPending();
  const before = match.fighters.map(({ state }) => ({ state }));    // for what must not depend on who acts first
  pairs.forEach(([fighter, opponent], i) => act(match, fighter, opponent, inputs[i], pending, before[1 - i]));
  pairs.forEach(forgetCombo);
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

function move(match, inputs) {
  const { fighters, arena } = match;
  const pairs = pairUp(fighters);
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
  separate(...fighters, arena);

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
function countDooms(match) {
  const due = match.fighters.filter(fighter => countDown(match, fighter));
  const isWon = match.fighters.some(fighter => fighter.health <= 0);
  if (!isWon) due.forEach(fighter => dropDead(match, fighter));
}

const pickWinner = (first, second) => {
  if (first.health === second.health) return null;    // a draw
  return first.health > second.health ? 0 : 1;
};

function judge(match) {
  match.timeLeft--;
  const [first, second] = match.fighters;
  const isKnockedOut = match.fighters.some(fighter => fighter.health <= 0);
  if (!isKnockedOut && match.timeLeft > 0) return;
  match.result = { winner: pickWinner(first, second), by: isKnockedOut ? 'ko' : 'time' };
  match.shots = [];
  match.things = [];
  endClash(match);
  match.fighters.forEach(cure);
  freeHeld(match);
}

function fight(match, inputs) {
  const { fighters } = match;
  fighters.forEach((fighter, i) => {
    noteButtons(match.tick, fighter, inputs[i]);
    advanceTimers(fighter);
    wearOff(fighter, match.tick);
  });
  const felt = fighters.map((fighter, i) => feelInput(fighter, inputs[i]));
  const cutOff = actBoth(match, felt);
  advanceThrows(match, felt);
  advanceClash(match, felt);
  move(match, felt);
  const shoves = findShoves(fighters);    // before the blows land, so that the two of a tick trade
  landBlows(match, findBlows(fighters, cutOff));
  landShoves(match, shoves);
  landThrows(match, findThrows(fighters));    // after the blows, so that a blow beats a throw
  ringShoves(match);
  spawnShots(match);
  startClash(match);
  moveShots(match);
  lingerThings(match);
  countDooms(match);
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

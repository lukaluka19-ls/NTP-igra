// What a fighter does next: one handler for each state, fed with this tick's input.

import { findRules } from '../abilities/rules.js';
import { feelInput } from './ailments.js';
import { isInFront, measureReach } from './body.js';
import { createCast, pickCast, startCast } from './casting.js';
import { countMaxChases, enter, rest, startAttack } from './fighter.js';
import { canBeHit } from './hits.js';
import { MOVES, SHOTS, lengthOf, pickBlow } from './moves.js';
import { buildOvertime } from './overtime.js';
import { tryShove } from './shove.js';
import { STATES } from './states.js';
import { isThrowOver, notePresses, tryThrow } from './throw.js';
import {
  BIG_CHARGE_TICKS, CHARGE_GAIN, CHASE_TICKS, DOWN_TICKS, ENERGY_COSTS, FOLLOW_WINDOW, GET_UP_TICKS, HEAL_HEALTH,
  HEAL_TICKS, LAUNCH_TICKS, MAX_ENERGY, MAX_HEALTH, PERFECT_REPEAT, SHOT_TAP_TICKS, SHOVE, SIDE_PUSH,
  SMASH_CHARGE_TICKS, SMASH_HOLD_TICKS, THROW_PRESS_WINDOW, TUMBLE_TICKS,
} from './tuning.js';

const ACTIONS = Object.freeze({
  idle: actFreely, run: actFreely, hover: actFreely, fly: actFreely, dash: actFreely,
  block: holdGuard,
  attack: followUp,
  smashCharge: chargeSmash,
  smash: finishSmash,
  chase: pursue,
  charge: gatherEnergy,
  shotAim: aimShot,
  shotCharge: chargeShot,
  shoot: recoverShot,
  shove: recoverShove,
  throw: recoverThrow,
  clash: () => {},    // the clash runs both of them, see clash.js
  drink,
  signature: perform, super: perform,
  held: () => {},
  stunned: shakeOff,
  dazed: shakeOff,
  launched: endLaunch,
  tumble: endTumble,
  down: stayDown,
  getUp: standUp,
  ko: () => {},
});

// pending: where the blows and grabs of a move are left, to be settled when both have acted.
// foeBefore: { state }, the opponent's as it was before either acted
export function act(match, fighter, opponent, input, pending, foeBefore) {
  ACTIONS[fighter.state](fighter, opponent, input, match, pending, foeBefore);
}

// what has to be remembered of the buttons in every state
export function noteButtons(tick, fighter, input) {
  const { attack, queued } = fighter;
  if (attack) attack.isHeld &&= input.meleeHeld && !input.melee;
  if (queued) queued.isHeld &&= input.meleeHeld;
  notePresses(tick, fighter, input);
  if (!input.blockTap) return;
  fighter.isCleanTap = tick - fighter.tapTick >= PERFECT_REPEAT;
  fighter.tapTick = tick;
  fighter.tapSide = pickSide(feelInput(fighter, input));
}

const pickSide = ({ x }) => (Math.abs(x) > SIDE_PUSH ? Math.sign(x) : 0);

function release(fighter, opponent, input, match) {
  rest(fighter);
  actFreely(fighter, opponent, input, match);
}

const canShoot = (fighter, input) => input.shot && fighter.energy >= ENERGY_COSTS.smallShot;
const canDrink = (fighter, input) => input.heal && !fighter.healUsed && fighter.health < MAX_HEALTH;

// the press of a blow on this tick, or null; a kick is never held into anything
function readBlow(input) {
  if (input.melee) return { button: 'P', isHeld: input.meleeHeld };
  return input.kick ? { button: 'K', isHeld: false } : null;
}

function startBlow(fighter, before, { button, isHeld }) {
  startAttack(fighter, 'attack', pickBlow(before, button), { isHeld, string: before + button });
}

function tryCast(fighter, input) {
  const slot = pickCast(fighter, input);
  if (slot) startCast(fighter, slot);
  return Boolean(slot);
}

function actFreely(fighter, opponent, input, match) {
  if (tryChase(fighter, opponent, input) || tryShove(fighter, input)) return;
  const blow = readBlow(input);
  if (input.block) enter(fighter, 'block');
  else if (tryCast(fighter, input) || tryThrow(match.tick, fighter, input)) return;
  else if (blow) startBlow(fighter, '', blow);
  else if (canShoot(fighter, input)) enter(fighter, 'shotAim');
  else if (canDrink(fighter, input)) startDrink(fighter);
  else if (input.charge && !input.dash) enter(fighter, 'charge');    // a dash is not cut short to charge
}

// a fresh dash tap goes after a body that a blow has sent flying; a heavy head keeps one from that
function tryChase(fighter, opponent, input) {
  const isFlying = STATES[opponent.state].flying && opponent.isChaseable;
  if (!input.dashTap || !isFlying || fighter.chases >= countMaxChases(fighter) || fighter.heavyHead > 0) return false;
  fighter.chases++;
  enter(fighter, 'chase');
  return true;
}

// once a blow has landed the fighter may already give chase
const tryChaseAfterHit = (fighter, opponent, input) => fighter.attack.hasHit && tryChase(fighter, opponent, input);

// a guard that is taking a blow can do nothing else yet
function holdGuard(fighter, opponent, input, match) {
  if (fighter.stun > 0 || tryShove(fighter, input)) return;
  if (!input.block) release(fighter, opponent, input, match);
}

function recoverShove(fighter, opponent, input, match) {
  if (fighter.attack.tick >= lengthOf(SHOVE)) release(fighter, opponent, input, match);
}

function recoverThrow(fighter, opponent, input, match) {
  if (isThrowOver(fighter.attack)) release(fighter, opponent, input, match);
}

// a jab begun a moment ago by the first of the two presses is still a throw: it cannot have landed yet
const isJabJustBegun = ({ attack }) => attack.name === 'jab' && attack.tick <= THROW_PRESS_WINDOW;

const tryThrowFromJab = (fighter, input, match) => isJabJustBegun(fighter) && tryThrow(match.tick, fighter, input);

// The point-blank blast: the shot button in a blow of a combo that has landed, on one still near enough.
// A combo has one
function tryBlast(fighter, opponent, input, foeBefore) {
  const blast = MOVES.blast;
  const isAsked = input.shot && fighter.attack.hasHit && fighter.combo.hits > 0 && !fighter.hasBlasted;
  if (!isAsked || fighter.energy < ENERGY_COSTS.blast) return false;
  const isThere = canBeHit(foeBefore, blast) && measureReach(fighter, opponent) <= blast.lunge && isInFront(fighter, opponent);
  if (!isThere) return false;
  fighter.energy -= ENERGY_COSTS.blast;
  fighter.hasBlasted = true;
  startAttack(fighter, 'attack', 'blast');
  return true;
}

function followUp(fighter, opponent, input, match, pending, foeBefore) {
  if (tryThrowFromJab(fighter, input, match) || tryBlast(fighter, opponent, input, foeBefore)) return;
  if (tryChaseAfterHit(fighter, opponent, input)) return;
  const { name, tick, isHeld, string } = fighter.attack;
  const move = MOVES[name];
  const activeEnd = move.startup + move.active;
  const canFollow = string !== '' && pickBlow(string, 'P') !== null && tick <= activeEnd + FOLLOW_WINDOW;
  if (canFollow) fighter.queued = readBlow(input) ?? fighter.queued;

  if (move.smashes && isHeld && tick >= SMASH_HOLD_TICKS) enter(fighter, 'smashCharge');
  else if (fighter.queued && tick >= activeEnd) startBlow(fighter, string, fighter.queued);
  else if (tick >= lengthOf(move)) release(fighter, opponent, input, match);
}

// the way a smash is aimed by what is held as it is let go: up and down before a side, or null
function readAim({ x, y }) {
  if (y !== 0) return y > 0 ? 'up' : 'down';
  const side = pickSide({ x });
  if (side === 0) return null;
  return side > 0 ? 'right' : 'left';
}

function chargeSmash(fighter, opponent, input) {
  if (input.meleeHeld && fighter.stateTicks < SMASH_CHARGE_TICKS) return;
  const power = Math.min(1, fighter.stateTicks / SMASH_CHARGE_TICKS);
  startAttack(fighter, 'smash', 'smash', { power });
  const way = readAim(input);
  if (way) fighter.attack.way = way;
}

function finishSmash(fighter, opponent, input, match, pending, foeBefore) {
  if (tryBlast(fighter, opponent, input, foeBefore) || tryChaseAfterHit(fighter, opponent, input)) return;
  if (fighter.attack.tick >= lengthOf(MOVES.smash)) release(fighter, opponent, input, match);
}

// a press during the chase waits until the other body is near enough to hit
function pursue(fighter, opponent, input, match) {
  fighter.queued = readBlow(input) ?? fighter.queued;

  if (!STATES[opponent.state].flying) release(fighter, opponent, input, match);
  else if (fighter.queued && measureReach(fighter, opponent) <= MOVES.chaseHit.lunge) startAttack(fighter, 'attack', 'chaseHit');
  else if (fighter.stateTicks >= CHASE_TICKS) release(fighter, opponent, input, match);
}

function gatherEnergy(fighter, opponent, input, match) {
  const isCalledAway = input.block || Boolean(readBlow(input)) || input.dashTap || canShoot(fighter, input) || canDrink(fighter, input)
    || Boolean(pickCast(fighter, input));
  if (!input.charge || isCalledAway) {
    release(fighter, opponent, input, match);
    return;
  }
  fighter.energy = Math.min(MAX_ENERGY, fighter.energy + CHARGE_GAIN);
  if (buildOvertime(match, fighter)) rest(fighter);
}

function shoot(fighter, name) {
  fighter.energy -= ENERGY_COSTS[name];
  startAttack(fighter, 'shoot', name);
}

// a shot is decided when the button is let go. Melee pressed just after it makes the two a throw
function aimShot(fighter, opponent, input, match) {
  if (fighter.stateTicks <= THROW_PRESS_WINDOW && tryThrow(match.tick, fighter, input)) return;
  if (!input.shotHeld) shoot(fighter, 'smallShot');
  else if (fighter.stateTicks >= SHOT_TAP_TICKS && fighter.energy >= ENERGY_COSTS.bigShot) enter(fighter, 'shotCharge');
}

function chargeShot(fighter, opponent, input) {
  if (input.shotHeld) return;
  shoot(fighter, fighter.stateTicks >= BIG_CHARGE_TICKS ? 'bigShot' : 'smallShot');
}

// a tap already let go is taken back, and paid back, if melee follows before the shot has left
function tryThrowFromShot(fighter, input, match) {
  const { name, tick } = fighter.attack;
  if (name !== 'smallShot' || tick > THROW_PRESS_WINDOW || !tryThrow(match.tick, fighter, input)) return false;
  fighter.energy = Math.min(MAX_ENERGY, fighter.energy + ENERGY_COSTS.smallShot);
  return true;
}

function recoverShot(fighter, opponent, input, match) {
  if (tryThrowFromShot(fighter, input, match)) return;
  if (fighter.attack.tick >= lengthOf(SHOTS[fighter.attack.name])) release(fighter, opponent, input, match);
}

// the one drink of the match is gone as soon as it is begun
function startDrink(fighter) {
  fighter.healUsed = true;
  enter(fighter, 'drink');
}

function drink(fighter, opponent, input, match) {
  if (fighter.stateTicks < HEAL_TICKS) return;
  fighter.health = Math.min(MAX_HEALTH, fighter.health + HEAL_HEALTH);
  release(fighter, opponent, input, match);
}

function perform(fighter, opponent, input, match, pending) {
  const { key, slot } = fighter.ability;
  const isDone = findRules(key, slot).update(createCast(match, fighter, fighter.ability, pending, input));
  // a parried blow of the move has already ended it
  if (isDone && STATES[fighter.state].casts) release(fighter, opponent, input, match);
}

function shakeOff(fighter, opponent, input, match) {
  if (fighter.stun === 0) release(fighter, opponent, input, match);
}

function lieDown(fighter) {
  enter(fighter, 'down');
  Object.assign(fighter.vel, { x: 0, y: 0, z: 0 });
}

function endLaunch(fighter) {
  if (fighter.stateTicks < LAUNCH_TICKS) return;
  if (fighter.pos.y > 0) enter(fighter, 'tumble');
  else lieDown(fighter);
}

function endTumble(fighter, opponent, input, match) {
  if (fighter.pos.y === 0) lieDown(fighter);
  else if (fighter.stateTicks >= TUMBLE_TICKS) release(fighter, opponent, input, match);
}

function stayDown(fighter) {
  if (fighter.stateTicks >= DOWN_TICKS) enter(fighter, 'getUp');
}

function standUp(fighter, opponent, input, match) {
  if (fighter.stateTicks >= GET_UP_TICKS) release(fighter, opponent, input, match);
}

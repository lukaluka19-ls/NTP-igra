// What a fighter does next: one handler for each state, fed with this tick's input.

import { findRules } from '../abilities/rules.js';
import { measureReach } from './body.js';
import { createCast, pickCast, startCast } from './casting.js';
import { countMaxChases, enter, rest, startAttack } from './fighter.js';
import { MOVES, SHOTS, lengthOf } from './moves.js';
import { buildOvertime } from './overtime.js';
import { tryShove } from './shove.js';
import { STATES } from './states.js';
import {
  BIG_CHARGE_TICKS, CHARGE_GAIN, CHASE_TICKS, DOWN_TICKS, ENERGY_COSTS, FOLLOW_WINDOW, GET_UP_TICKS, HEAL_HEALTH,
  HEAL_TICKS, LAUNCH_TICKS, MAX_ENERGY, MAX_HEALTH, PERFECT_REPEAT, SHOT_TAP_TICKS, SHOVE, SMASH_CHARGE_TICKS,
  SMASH_HOLD_TICKS, TUMBLE_TICKS,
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

// pending: where the blows and grabs of a move are left, to be settled when both have acted
export function act(match, fighter, opponent, input, pending) {
  ACTIONS[fighter.state](fighter, opponent, input, match, pending);
}

// what has to be remembered of the buttons in every state
export function noteButtons(tick, fighter, input) {
  const { attack, queued } = fighter;
  if (attack) attack.isHeld &&= input.meleeHeld && !input.melee;
  if (queued) queued.isHeld &&= input.meleeHeld;
  if (!input.blockTap) return;
  fighter.isCleanTap = tick - fighter.tapTick >= PERFECT_REPEAT;
  fighter.tapTick = tick;
}

function release(fighter, opponent, input) {
  rest(fighter);
  actFreely(fighter, opponent, input);
}

const canShoot = (fighter, input) => input.shot && fighter.energy >= ENERGY_COSTS.smallShot;
const canDrink = (fighter, input) => input.heal && !fighter.healUsed && fighter.health < MAX_HEALTH;

function tryCast(fighter, input) {
  const slot = pickCast(fighter, input);
  if (slot) startCast(fighter, slot);
  return Boolean(slot);
}

function actFreely(fighter, opponent, input) {
  if (tryChase(fighter, opponent, input) || tryShove(fighter, input)) return;
  if (input.block) enter(fighter, 'block');
  else if (tryCast(fighter, input)) return;
  else if (input.melee) startAttack(fighter, 'attack', 'jab', { isHeld: input.meleeHeld });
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
function holdGuard(fighter, opponent, input) {
  if (fighter.stun > 0 || tryShove(fighter, input)) return;
  if (!input.block) release(fighter, opponent, input);
}

function recoverShove(fighter, opponent, input) {
  if (fighter.attack.tick >= lengthOf(SHOVE)) release(fighter, opponent, input);
}

function followUp(fighter, opponent, input) {
  if (tryChaseAfterHit(fighter, opponent, input)) return;
  const { name, tick, isHeld } = fighter.attack;
  const move = MOVES[name];
  const activeEnd = move.startup + move.active;
  if (input.melee && move.next && tick <= activeEnd + FOLLOW_WINDOW) fighter.queued = { isHeld: input.meleeHeld };

  if (move.smashes && isHeld && tick >= SMASH_HOLD_TICKS) enter(fighter, 'smashCharge');
  else if (fighter.queued && tick >= activeEnd) startAttack(fighter, 'attack', move.next, fighter.queued);
  else if (tick >= lengthOf(move)) release(fighter, opponent, input);
}

function chargeSmash(fighter, opponent, input) {
  if (input.meleeHeld && fighter.stateTicks < SMASH_CHARGE_TICKS) return;
  const power = Math.min(1, fighter.stateTicks / SMASH_CHARGE_TICKS);
  startAttack(fighter, 'smash', 'smash', { power });
}

function finishSmash(fighter, opponent, input) {
  if (tryChaseAfterHit(fighter, opponent, input)) return;
  if (fighter.attack.tick >= lengthOf(MOVES.smash)) release(fighter, opponent, input);
}

// a melee press during the chase waits until the other body is near enough to hit
function pursue(fighter, opponent, input) {
  if (input.melee) fighter.queued = { isHeld: false };

  if (!STATES[opponent.state].flying) release(fighter, opponent, input);
  else if (fighter.queued && measureReach(fighter, opponent) <= MOVES.chaseHit.lunge) startAttack(fighter, 'attack', 'chaseHit');
  else if (fighter.stateTicks >= CHASE_TICKS) release(fighter, opponent, input);
}

function gatherEnergy(fighter, opponent, input, match) {
  const isCalledAway = input.block || input.melee || input.dashTap || canShoot(fighter, input) || canDrink(fighter, input)
    || Boolean(pickCast(fighter, input));
  if (!input.charge || isCalledAway) {
    release(fighter, opponent, input);
    return;
  }
  fighter.energy = Math.min(MAX_ENERGY, fighter.energy + CHARGE_GAIN);
  if (buildOvertime(match, fighter)) rest(fighter);
}

function shoot(fighter, name) {
  fighter.energy -= ENERGY_COSTS[name];
  startAttack(fighter, 'shoot', name);
}

// a shot is decided when the button is let go
function aimShot(fighter, opponent, input) {
  if (!input.shotHeld) shoot(fighter, 'smallShot');
  else if (fighter.stateTicks >= SHOT_TAP_TICKS && fighter.energy >= ENERGY_COSTS.bigShot) enter(fighter, 'shotCharge');
}

function chargeShot(fighter, opponent, input) {
  if (input.shotHeld) return;
  shoot(fighter, fighter.stateTicks >= BIG_CHARGE_TICKS ? 'bigShot' : 'smallShot');
}

function recoverShot(fighter, opponent, input) {
  if (fighter.attack.tick >= lengthOf(SHOTS[fighter.attack.name])) release(fighter, opponent, input);
}

// the one drink of the match is gone as soon as it is begun
function startDrink(fighter) {
  fighter.healUsed = true;
  enter(fighter, 'drink');
}

function drink(fighter, opponent, input) {
  if (fighter.stateTicks < HEAL_TICKS) return;
  fighter.health = Math.min(MAX_HEALTH, fighter.health + HEAL_HEALTH);
  release(fighter, opponent, input);
}

function perform(fighter, opponent, input, match, pending) {
  const { key, slot } = fighter.ability;
  const isDone = findRules(key, slot).update(createCast(match, fighter, fighter.ability, pending, input));
  // a parried blow of the move has already ended it
  if (isDone && STATES[fighter.state].casts) release(fighter, opponent, input);
}

function shakeOff(fighter, opponent, input) {
  if (fighter.stun === 0) release(fighter, opponent, input);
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

function endTumble(fighter, opponent, input) {
  if (fighter.pos.y === 0) lieDown(fighter);
  else if (fighter.stateTicks >= TUMBLE_TICKS) release(fighter, opponent, input);
}

function stayDown(fighter) {
  if (fighter.stateTicks >= DOWN_TICKS) enter(fighter, 'getUp');
}

function standUp(fighter, opponent, input) {
  if (fighter.stateTicks >= GET_UP_TICKS) release(fighter, opponent, input);
}

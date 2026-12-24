// What a fighter does next: one handler for each state, fed with this tick's input.

import { measureReach } from './body.js';
import { enter, rest, startAttack } from './fighter.js';
import { MOVES, lengthOf } from './moves.js';
import { STATES } from './states.js';
import {
  CHASE_TICKS, DOWN_TICKS, FOLLOW_WINDOW, GET_UP_TICKS, LAUNCH_TICKS, MAX_CHASES, PERFECT_REPEAT, SMASH_CHARGE_TICKS,
  SMASH_HOLD_TICKS, TUMBLE_TICKS,
} from './tuning.js';

const ACTIONS = Object.freeze({
  idle: actFreely, run: actFreely, hover: actFreely, fly: actFreely, dash: actFreely,
  block: holdGuard,
  attack: followUp,
  smashCharge: chargeSmash,
  smash: finishSmash,
  chase: pursue,
  stunned: shakeOff,
  dazed: shakeOff,
  launched: endLaunch,
  tumble: endTumble,
  down: stayDown,
  getUp: standUp,
  ko: () => {},
});

export function act(fighter, opponent, input) {
  ACTIONS[fighter.state](fighter, opponent, input);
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

function actFreely(fighter, opponent, input) {
  if (tryChase(fighter, opponent, input)) return;
  if (input.block) enter(fighter, 'block');
  else if (input.melee) startAttack(fighter, 'attack', 'jab', { isHeld: input.meleeHeld });
}

// a fresh dash tap goes after a body that a blow has sent flying
function tryChase(fighter, opponent, input) {
  const isFlying = STATES[opponent.state].flying && opponent.isChaseable;
  if (!input.dashTap || !isFlying || fighter.chases >= MAX_CHASES) return false;
  fighter.chases++;
  enter(fighter, 'chase');
  return true;
}

// once a blow has landed the fighter may already give chase
const tryChaseAfterHit = (fighter, opponent, input) => fighter.attack.hasHit && tryChase(fighter, opponent, input);

function holdGuard(fighter, opponent, input) {
  if (fighter.stun === 0 && !input.block) release(fighter, opponent, input);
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

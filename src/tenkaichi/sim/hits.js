// Which blows reach their target this tick, and what a blow or a shot does to whoever it meets.
// strike takes { attacker, defender, move, power, source }; source is where it comes from, which
// decides the side that is hit and the way they are thrown.

import { aheadOf, isInFront, measureReach } from './body.js';
import { enter } from './fighter.js';
import { MOVES, isActive } from './moves.js';
import { STATES } from './states.js';
import {
  BODY_HEIGHT, CHIP_SHARE, DAZE_TICKS, ENERGY_PER_DAMAGE_DEALT, ENERGY_PER_DAMAGE_TAKEN, GROUND_LIFT, KO_SPEED,
  MAX_ENERGY, MAX_GUARD, PERFECT_STUN, PERFECT_TICKS, STEEPEST_LAUNCH,
} from './tuning.js';

export function canBeHit(fighter, move) {
  const { untouchable, flying } = STATES[fighter.state];
  return !untouchable && (!flying || Boolean(move.catchesFlying));
}

function reaches(attacker, defender, move) {
  return measureReach(attacker, defender) <= move.reach && isInFront(attacker, defender);
}

function findBlow(attacker, defender) {
  const { attack } = attacker;
  if (!attack || attack.hasHit) return null;
  const move = MOVES[attack.name];
  if (!move || !isActive(move, attack.tick) || !canBeHit(defender, move) || !reaches(attacker, defender, move)) return null;
  return { attacker, defender, move, attack };
}

// both are looked at before either lands, so that two blows on the same tick trade
export function findBlows([first, second]) {
  return [findBlow(first, second), findBlow(second, first)].filter(Boolean);
}

const stopAttacker = ({ attacker }) => Object.assign(attacker.vel, { x: 0, y: 0, z: 0 });

// all stop before any strikes, so that the stop of one does not wipe what the other's blow did to them
export function landBlows(match, blows) {
  blows.forEach(stopAttacker);
  blows.forEach(blow => landBlow(match, blow));
}

function landBlow(match, { attacker, defender, move, attack }) {
  attack.hasHit = true;
  const isParried = strike(match, { attacker, defender, move, power: attack.power, source: attacker });
  if (isParried) stunParried(attacker);
}

// true when it was a perfect block, and the blow is for its sender to answer for
export function strike(match, blow) {
  const { defender, source } = blow;
  if (isPerfect(match.tick, source, defender)) {
    report(match, 'perfect', defender);
    return true;
  }
  if (STATES[defender.state].blocks && isInFront(defender, source)) block(match, blow);
  else wound(match, blow);
  return false;
}

function isPerfect(tick, source, defender) {
  const isTimed = defender.isCleanTap && tick - defender.tapTick < PERFECT_TICKS;
  return isTimed && Boolean(STATES[defender.state].canParry) && isInFront(defender, source);
}

function report(match, type, fighter) {
  const { x, y, z } = fighter.pos;
  match.events.push({ type, fighter: match.fighters.indexOf(fighter), pos: { x, y: y + BODY_HEIGHT / 2, z } });
}

function stunParried(attacker) {
  enter(attacker, 'stunned');
  attacker.stun = PERFECT_STUN;
}

// level and away from the attacker
function findWayBack(attacker, defender) {
  const x = defender.pos.x - attacker.pos.x, z = defender.pos.z - attacker.pos.z;
  const flat = Math.hypot(x, z);
  return flat > 0 ? { x: x / flat, z: z / flat, flat } : { ...aheadOf(attacker.yaw), flat };
}

function push(attacker, defender, speed) {
  const away = findWayBack(attacker, defender);
  Object.assign(defender.vel, { x: away.x * speed, y: 0, z: away.z * speed });
}

// up or down as the two stand, but not so steeply that they go nowhere, and off the ground if on it
function fling(attacker, defender, speed) {
  const away = findWayBack(attacker, defender);
  const slope = Math.atan2(defender.pos.y - attacker.pos.y, away.flat);
  const limited = Math.min(Math.max(slope, -STEEPEST_LAUNCH), STEEPEST_LAUNCH);
  const pitch = defender.pos.y > 0 ? limited : Math.max(limited, GROUND_LIFT);
  const level = Math.cos(pitch) * speed;
  Object.assign(defender.vel, { x: away.x * level, y: Math.sin(pitch) * speed, z: away.z * level });
}

function gainEnergy(fighter, amount) {
  fighter.energy = Math.min(MAX_ENERGY, fighter.energy + amount);
}

function takeHealth(attacker, defender, damage) {
  defender.health -= damage;
  gainEnergy(attacker, damage * ENERGY_PER_DAMAGE_DEALT);
  gainEnergy(defender, damage * ENERGY_PER_DAMAGE_TAKEN);
}

function block(match, { attacker, defender, move, source }) {
  const chip = move.damage * CHIP_SHARE;
  takeHealth(attacker, defender, Math.min(chip, Math.max(0, defender.health - 1)));    // chip never takes the last point
  defender.guard -= move.guardDamage;
  push(source, defender, move.push);
  enter(defender, 'block');
  defender.stun = move.blockstun;
  report(match, 'blocked', defender);
  if (defender.guard <= 0) breakGuard(match, defender);
}

function breakGuard(match, defender) {
  defender.guard = MAX_GUARD;
  enter(defender, 'dazed');
  defender.stun = DAZE_TICKS;
  report(match, 'guardBroken', defender);
}

const pickLaunch = ({ launch }, power) => (Array.isArray(launch) ? launch[0] + (launch[1] - launch[0]) * power : launch);

function launch(match, { defender, move, power, source }) {
  fling(source, defender, pickLaunch(move, power));
  enter(defender, 'launched');
  defender.isChaseable = Boolean(move.chaseable);
  report(match, 'launched', defender);
}

function stagger({ defender, move, source }) {
  push(source, defender, move.push);
  enter(defender, 'stunned');
  defender.stun = move.stun;
}

function knockOut(match, { defender, source }) {
  fling(source, defender, KO_SPEED);
  enter(defender, 'ko');
  report(match, 'ko', defender);
}

function wound(match, blow) {
  const { attacker, defender, move } = blow;
  const least = match.isTraining ? 1 : 0;    // nobody drops in training
  const damage = Math.min(move.damage, defender.health - least);
  takeHealth(attacker, defender, damage);
  attacker.combo.hits++;
  attacker.combo.damage += damage;
  report(match, 'hit', defender);
  if (defender.health <= 0) knockOut(match, blow);
  else if (move.launch) launch(match, blow);
  else stagger(blow);
}

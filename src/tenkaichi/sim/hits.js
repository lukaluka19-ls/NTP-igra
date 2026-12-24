// Which blows reach their target this tick, and what each one does to them.

import { aheadOf, isInFront, measureReach } from './body.js';
import { enter } from './fighter.js';
import { MOVES, isActive } from './moves.js';
import { STATES } from './states.js';
import {
  BODY_HEIGHT, CHIP_SHARE, DAZE_TICKS, GROUND_LIFT, KO_SPEED, MAX_GUARD, PERFECT_STUN, PERFECT_TICKS, STEEPEST_LAUNCH,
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
  if (!isActive(move, attack.tick) || !canBeHit(defender, move) || !reaches(attacker, defender, move)) return null;
  return { attacker, defender, move, attack };
}

// both are looked at before either lands, so that two blows on the same tick trade
export function findBlows([first, second]) {
  return [findBlow(first, second), findBlow(second, first)].filter(Boolean);
}

export function landBlow(match, blow) {
  const { attacker, defender, attack } = blow;
  attack.hasHit = true;
  Object.assign(attacker.vel, { x: 0, y: 0, z: 0 });
  if (isPerfect(match.tick, attacker, defender)) parry(match, blow);
  else if (STATES[defender.state].blocks && isInFront(defender, attacker)) block(match, blow);
  else wound(match, blow);
}

function isPerfect(tick, attacker, defender) {
  const isTimed = defender.isCleanTap && tick - defender.tapTick < PERFECT_TICKS;
  return isTimed && Boolean(STATES[defender.state].canParry) && isInFront(defender, attacker);
}

function report(match, type, fighter) {
  const { x, y, z } = fighter.pos;
  match.events.push({ type, fighter: match.fighters.indexOf(fighter), pos: { x, y: y + BODY_HEIGHT / 2, z } });
}

function parry(match, { attacker, defender }) {
  enter(attacker, 'stunned');
  attacker.stun = PERFECT_STUN;
  report(match, 'perfect', defender);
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

function block(match, { attacker, defender, move }) {
  const chip = move.damage * CHIP_SHARE;
  defender.health -= Math.min(chip, Math.max(0, defender.health - 1));    // chip never takes the last point
  defender.guard -= move.guardDamage;
  push(attacker, defender, move.push);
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

const pickLaunch = ({ launch }, { power }) => (Array.isArray(launch) ? launch[0] + (launch[1] - launch[0]) * power : launch);

function launch(match, { attacker, defender, move, attack }) {
  fling(attacker, defender, pickLaunch(move, attack));
  enter(defender, 'launched');
  defender.isChaseable = Boolean(move.chaseable);
  report(match, 'launched', defender);
}

function stagger(attacker, defender, move) {
  push(attacker, defender, move.push);
  enter(defender, 'stunned');
  defender.stun = move.stun;
}

function knockOut(match, { attacker, defender }) {
  fling(attacker, defender, KO_SPEED);
  enter(defender, 'ko');
  report(match, 'ko', defender);
}

function wound(match, blow) {
  const { attacker, defender, move } = blow;
  const damage = Math.min(move.damage, defender.health);
  defender.health -= damage;
  attacker.combo.hits++;
  attacker.combo.damage += damage;
  report(match, 'hit', defender);
  if (defender.health <= 0) knockOut(match, blow);
  else if (move.launch) launch(match, blow);
  else stagger(attacker, defender, move);
}

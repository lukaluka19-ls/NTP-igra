// The shots in the air, as plain data in match.shots. One homes on the other fighter, turning no
// faster than its turn rate, until it has gone by them. A perfect block sends it back.

import { ABILITY_SHOTS } from '../abilities/rules.js';
import { aheadOf, chestOf, measureFromSpine } from './body.js';
import { canBeHit, strike } from './hits.js';
import { SHOTS } from './moves.js';
import { damageRock, findRockAt } from './rocks.js';
import { BODY_RADIUS } from './tuning.js';

const SAME_SPOT = 1e-6;
const SOURCE_BACK = 2;    // metres: a shot hits and throws as a blow from this far back along its path

export const findShot = name => SHOTS[name] ?? ABILITY_SHOTS[name];
export const isBigShot = name => findShot(name).radius >= 0.5;    // heard and seen as a heavy one

const scale = ({ x, y, z }, factor) => ({ x: x * factor, y: y * factor, z: z * factor });
const extend = (from, way, length) => ({ x: from.x + way.x * length, y: from.y + way.y * length, z: from.z + way.z * length });
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;

// the way from a point to a fighter's chest; along the yaw when it is on that very spot
function aimAt(from, target, yaw) {
  const to = extend(chestOf(target), from, -1);
  const length = Math.hypot(to.x, to.y, to.z);
  return length < SAME_SPOT ? { ...aheadOf(yaw), y: 0 } : scale(to, 1 / length);
}

// from the chest, or from the shot's own height above the feet
export function spawnShot(match, owner, name) {
  const fighter = match.fighters[owner], target = match.fighters[1 - owner];
  const { radius, speed, height } = findShot(name);
  const from = height ? { ...fighter.pos, y: Math.min(fighter.pos.y + height, match.arena.ceiling) } : chestOf(fighter);
  const way = aimAt(from, target, fighter.yaw);
  const pos = extend(from, way, BODY_RADIUS + radius);
  match.shots.push({ owner, name, pos, vel: scale(way, speed), age: 0, isHoming: true });
  match.events.push({ type: 'shot', name, fighter: owner, pos: { ...pos } });
}

export function spawnShots(match) {
  match.fighters.forEach(({ attack }, owner) => {
    if (attack && SHOTS[attack.name]?.startup === attack.tick) spawnShot(match, owner, attack.name);
  });
}

function steerShot(shot, target) {
  const { speed, turn } = findShot(shot.name);
  const way = scale(shot.vel, 1 / speed);
  const wanted = aimAt(shot.pos, target, target.yaw);
  const cos = Math.min(1, dot(way, wanted));
  if (cos < 0) {
    shot.isHoming = false;    // gone by: it does not come round again
    return;
  }
  const angle = Math.acos(cos);
  if (angle <= turn) {
    shot.vel = scale(wanted, speed);
    return;
  }
  const side = scale(extend(wanted, way, -cos), 1 / Math.sin(angle));
  shot.vel = scale(extend(scale(way, Math.cos(turn)), side, Math.sin(turn)), speed);
}

function deflect(match, shot) {
  shot.owner = 1 - shot.owner;
  const sender = match.fighters[1 - shot.owner];
  const way = aimAt(shot.pos, sender, sender.yaw);
  Object.assign(shot, { vel: scale(way, findShot(shot.name).speed), age: 0, isHoming: true });
}

// true when it was sent back and flies on
function landShot(match, shot, defender) {
  const blow = findShot(shot.name);
  const way = scale(shot.vel, 1 / blow.speed);
  const source = { pos: extend(defender.pos, way, -SOURCE_BACK), yaw: Math.atan2(way.x, way.z) };
  const attacker = match.fighters[shot.owner];
  const isParried = strike(match, { attacker, defender, move: blow, power: 0, source });
  if (isParried) deflect(match, shot);
  return isParried;
}

function isSpent({ radius, ceiling }, { pos, age }, { life }) {
  return age >= life || Math.hypot(pos.x, pos.z) > radius || pos.y < 0 || pos.y > ceiling;
}

// one tick of one shot; false when it is over
function advanceShot(match, shot) {
  const blow = findShot(shot.name);
  const target = match.fighters[1 - shot.owner];
  if (shot.isHoming) steerShot(shot, target);
  shot.pos = extend(shot.pos, shot.vel, 1);
  shot.age++;

  const rock = findRockAt(match.arena.rocks, shot.pos, blow.radius);
  if (rock) damageRock(match, rock, blow.rockDamage);
  if (rock || isSpent(match.arena, shot, blow)) {
    match.events.push({ type: 'fizzle', name: shot.name, fighter: shot.owner, pos: { ...shot.pos } });
    return false;
  }
  const isThere = measureFromSpine(target, shot.pos).gap < blow.radius + BODY_RADIUS;
  if (!isThere || !canBeHit(target, blow)) return true;
  return landShot(match, shot, target);
}

export function moveShots(match) {
  match.shots = match.shots.filter(shot => advanceShot(match, shot));
}

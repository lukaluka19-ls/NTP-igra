// The shots in the air, as plain data in match.shots. One homes on its target, turning no
// faster than its turn rate, until it has gone by them, and hits the first of theirs in its way. A perfect block sends it back. A ball that
// stays in play is run by ball.js.

import { ABILITY_SHOTS } from '../abilities/rules.js';
import { advanceBall, kickBall } from './ball.js';
import { aheadOf, chestOf, measureFromSpine, swing } from './body.js';
import { canBeHit, sourceBehind, strike } from './hits.js';
import { SHOTS } from './moves.js';
import { damageRock, findRockAt } from './rocks.js';
import { isOut, listFoes, pickFoeIndex } from './teams.js';
import { BODY_RADIUS } from './tuning.js';

const SAME_SPOT = 1e-6;

export const findShot = name => SHOTS[name] ?? ABILITY_SHOTS[name];
export const isBigShot = name => findShot(name).radius >= 0.5;    // heard and seen as a heavy one

const scale = ({ x, y, z }, factor) => ({ x: x * factor, y: y * factor, z: z * factor });
const extend = (from, way, length) => ({ x: from.x + way.x * length, y: from.y + way.y * length, z: from.z + way.z * length });

// the way from a point to a fighter's chest; along the yaw when it is on that very spot
function aimAt(from, target, yaw) {
  const to = extend(chestOf(target), from, -1);
  const length = Math.hypot(to.x, to.y, to.z);
  return length < SAME_SPOT ? { ...aheadOf(yaw), y: 0 } : scale(to, 1 / length);
}

// the way turned up by so much
function climb(way, rise) {
  const level = Math.hypot(way.x, way.z);
  if (rise === 0 || level < SAME_SPOT) return way;
  const pitch = Math.atan2(way.y, level) + rise;
  const share = Math.cos(pitch) / level;
  return { x: way.x * share, y: Math.sin(pitch), z: way.z * share };
}

// the way turned to the right by so much, or to the left if negative
function veer({ x, y, z }, aside) {
  const cos = Math.cos(aside), sin = Math.sin(aside);
  return { x: x * cos - z * sin, y, z: z * cos + x * sin };
}

// no more than it can bend back before it is there, so that it still arrives
function limitBend(angle, from, target, { speed, turn }) {
  const to = chestOf(target);
  const ticks = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z) / speed;
  const most = turn * ticks / 2;
  return Math.min(Math.max(angle, -most), most);
}

// from the chest, or from the shot's own height above the feet. rise and aside: radians it leaves above
// and to the right of the line to the other one, and homes back from
export function spawnShot(match, owner, name, { rise = 0, aside = 0 } = {}) {
  const fighter = match.fighters[owner], aimedAt = pickFoeIndex(fighter), target = match.fighters[aimedAt];
  const blow = findShot(name);
  if (blow.bounces) {
    kickBall(match, owner, name, blow);
    return;
  }
  const { radius, speed, height } = blow;
  const from = height ? { ...fighter.pos, y: Math.min(fighter.pos.y + height, match.arena.ceiling) } : chestOf(fighter);
  const aimed = climb(aimAt(from, target, fighter.yaw), limitBend(rise, from, target, blow));
  const way = veer(aimed, limitBend(aside, from, target, blow));
  const pos = extend(from, way, BODY_RADIUS + radius);
  match.shots.push({ owner, target: aimedAt, name, pos, vel: scale(way, speed), age: 0, isHoming: true });
  match.events.push({ type: 'shot', name, fighter: owner, pos: { ...pos } });
}

export function spawnShots(match) {
  match.fighters.forEach(({ attack }, owner) => {
    if (attack && SHOTS[attack.name]?.startup === attack.tick) spawnShot(match, owner, attack.name);
  });
}

function steerShot(shot, target) {
  const { speed, turn } = findShot(shot.name);
  const way = swing(scale(shot.vel, 1 / speed), aimAt(shot.pos, target, target.yaw), turn);
  if (way && !isOut(target)) shot.vel = scale(way, speed);
  else shot.isHoming = false;
}

function deflect(match, shot, defender) {
  const sender = match.fighters[shot.owner];
  const way = aimAt(shot.pos, sender, sender.yaw);
  Object.assign(shot, {
    owner: match.fighters.indexOf(defender), target: shot.owner,
    vel: scale(way, findShot(shot.name).speed), age: 0, isHoming: true,
  });
}

// true when it was sent back and flies on
function landShot(match, shot, defender) {
  const blow = findShot(shot.name);
  const source = sourceBehind(defender, shot.vel);
  const attacker = match.fighters[shot.owner];
  const isParried = strike(match, { attacker, defender, move: blow, power: 0, source });
  if (isParried) deflect(match, shot, defender);
  return isParried;
}

function isSpent({ radius, ceiling }, { pos, age }, { life }) {
  return age >= life || Math.hypot(pos.x, pos.z) > radius || pos.y < 0 || pos.y > ceiling;
}

// the first of theirs it is in and can hit
function findMet(match, { owner, pos }, blow) {
  return listFoes(match, match.fighters[owner])
    .find(foe => measureFromSpine(foe, pos).gap < blow.radius + BODY_RADIUS && canBeHit(foe, blow));
}

// one tick of one shot; false when it is over
function advanceShot(match, shot) {
  const blow = findShot(shot.name);
  if (blow.bounces) return advanceBall(match, shot, blow);
  if (shot.isHoming) steerShot(shot, match.fighters[shot.target]);
  shot.pos = extend(shot.pos, shot.vel, 1);
  shot.age++;

  const rock = findRockAt(match.arena.rocks, shot.pos, blow.radius);
  if (rock) damageRock(match, rock, blow.rockDamage);
  if (rock || isSpent(match.arena, shot, blow)) {
    match.events.push({ type: 'fizzle', name: shot.name, fighter: shot.owner, pos: { ...shot.pos } });
    return false;
  }
  const met = findMet(match, shot, blow);
  return met ? landShot(match, shot, met) : true;
}

export function moveShots(match) {
  match.shots = match.shots.filter(shot => advanceShot(match, shot));
}

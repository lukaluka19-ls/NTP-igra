// A shot that is a ball in play (bounces, in its numbers) does not home and does not die on what it
// meets: it is lobbed, falls and bounces off the ground, the wall, the ceiling and the rocks, and any
// melee blow that reaches it sends it at the one its owner faces, the target. owner is who sent it last, and it hurts
// any of the other side while it is live; thrower is whose move it is. A body it meets sends it back off, no
// longer live. It is over after `hits` bodies, of which only the first is hurt, or after its life.
// Past the edge of the fight, as past the screen's in the 2D game, it comes off the ground back
// towards it.

import { aheadOf, chestOf, isInFront, measureFromSpine } from './body.js';
import { canBeHit, sourceBehind, strike } from './hits.js';
import { MOVES, isActive } from './moves.js';
import { findRockAt } from './rocks.js';
import { listFoes, pickFoeIndex } from './teams.js';
import { BODY_RADIUS } from './tuning.js';

const LEAST_FLIGHT = 8;    // ticks a lob takes, however near
const SAME_SPOT = 1e-6;
const ON_TOP = 0.7;        // a way out of a rock pointing up more than this: the ball hops off it
const BODY_KEEPS = 0.6;    // share of its way a ball keeps as it comes back off a body
const FIELD_MARGIN = 8;    // metres the edge of the fight lies beyond the two fighters, from their middle

// the velocity that brings a ball from one point onto another, at about this speed, as it falls
function lob(from, to, speed, gravity) {
  const x = to.x - from.x, y = to.y - from.y, z = to.z - from.z;
  const ticks = Math.max(LEAST_FLIGHT, Math.ceil(Math.hypot(x, y, z) / speed));
  return { x: x / ticks, y: y / ticks + gravity * (ticks + 1) / 2, z: z / ticks };
}

const tell = (match, ball, type) =>
  match.events.push({ type, name: ball.name, fighter: ball.owner, pos: { ...ball.pos } });

// where a fighter's ball lies before the kick: at their feet, a step ahead
export function placeBall({ pos, yaw }, { radius, ahead }) {
  const way = aheadOf(yaw);
  return { x: pos.x + way.x * ahead, y: Math.max(pos.y + radius, radius), z: pos.z + way.z * ahead };
}

// replaces the one the same fighter kicked before
export function kickBall(match, owner, name, blow) {
  const fighter = match.fighters[owner], aimedAt = pickFoeIndex(fighter);
  const pos = placeBall(fighter, blow);
  const ball = {
    owner, target: aimedAt, thrower: owner, name, pos, vel: lob(pos, chestOf(match.fighters[aimedAt]), blow.speed, blow.gravity),
    age: 0, isHoming: false, isLive: true, hits: 0, kickedBy: null,
  };
  match.shots = match.shots.filter(shot => shot.name !== name || shot.thrower !== owner);
  match.shots.push(ball);
  tell(match, ball, 'punted');
}

// turns the velocity back off a surface whose outward way is `normal`, if it is going into it
function reflect(vel, normal, keep) {
  const into = vel.x * normal.x + vel.y * normal.y + vel.z * normal.z;
  if (into >= 0) return false;
  for (const axis of ['x', 'y', 'z']) vel[axis] -= (1 + keep) * into * normal[axis];
  return true;
}

function bounceOffGround(ball, { radius, hop, keep }) {
  const { pos, vel } = ball;
  if (pos.y >= radius) return false;
  pos.y = radius;
  Object.assign(vel, { x: vel.x * keep, y: Math.max(hop, -vel.y * keep), z: vel.z * keep });
  return true;
}

function bounceOffCeiling(ball, { radius, keep }, ceiling) {
  if (ball.pos.y <= ceiling - radius) return false;
  ball.pos.y = ceiling - radius;
  return reflect(ball.vel, { x: 0, y: -1, z: 0 }, keep);
}

function bounceOffWall(ball, { radius, keep }, arenaRadius) {
  const { pos, vel } = ball;
  const distance = Math.hypot(pos.x, pos.z), limit = arenaRadius - radius;
  if (distance <= limit) return false;
  pos.x *= limit / distance;
  pos.z *= limit / distance;
  return reflect(vel, { x: -pos.x / limit, y: 0, z: -pos.z / limit }, keep);
}

function bounceOffRock(ball, { radius, hop, keep }, rocks) {
  const rock = findRockAt(rocks, ball.pos, radius);
  if (!rock) return false;
  const x = ball.pos.x - rock.pos.x, y = ball.pos.y - rock.pos.y, z = ball.pos.z - rock.pos.z;
  const distance = Math.hypot(x, y, z);
  const normal = distance < SAME_SPOT ? { x: 0, y: 1, z: 0 } : { x: x / distance, y: y / distance, z: z / distance };
  const out = rock.radius + radius;
  Object.assign(ball.pos, { x: rock.pos.x + normal.x * out, y: rock.pos.y + normal.y * out, z: rock.pos.z + normal.z * out });
  const isTurned = reflect(ball.vel, normal, keep);
  if (normal.y > ON_TOP) ball.vel.y = Math.max(ball.vel.y, hop);
  return isTurned;
}

// for a ball that has just come off the ground: round again if it is leaving the fight
function turnBack({ pos, vel }, [first, second]) {
  const x = pos.x - (first.pos.x + second.pos.x) / 2, z = pos.z - (first.pos.z + second.pos.z) / 2;
  const edge = Math.hypot(second.pos.x - first.pos.x, second.pos.z - first.pos.z) / 2 + FIELD_MARGIN;
  const distance = Math.hypot(x, z);
  if (distance > edge) reflect(vel, { x: -x / distance, y: 0, z: -z / distance }, 1);
}

function fall(match, ball, blow) {
  const { radius, ceiling, rocks } = match.arena;
  ball.vel.y -= blow.gravity;
  for (const axis of ['x', 'y', 'z']) ball.pos[axis] += ball.vel[axis];
  const isOffGround = bounceOffGround(ball, blow);
  if (isOffGround) turnBack(ball, [match.fighters[ball.owner], match.fighters[ball.target]]);
  const bounces = [
    isOffGround, bounceOffCeiling(ball, blow, ceiling), bounceOffWall(ball, blow, radius), bounceOffRock(ball, blow, rocks),
  ];
  if (bounces.some(Boolean)) tell(match, ball, 'bounced');
}

// whether a melee blow of theirs that is out now gets to the ball, and has not met it already
function kicks(fighter, index, ball, { radius, kickReach }) {
  const { attack, action } = fighter;
  const move = attack && MOVES[attack.name];
  if (!move || !isActive(move, attack.tick) || !isInFront(fighter, ball)) return false;
  if (ball.kickedBy?.fighter === index && ball.kickedBy.action === action) return false;
  return measureFromSpine(fighter, ball.pos).gap - BODY_RADIUS - radius <= move.reach + kickReach;
}

function send(match, ball, owner, target, blow) {
  Object.assign(ball, { owner, target, isLive: true, vel: lob(ball.pos, chestOf(match.fighters[target]), blow.returnSpeed, blow.gravity) });
}

function takeKicks(match, ball, blow) {
  match.fighters.forEach((fighter, i) => {
    if (!kicks(fighter, i, ball, blow)) return;
    ball.kickedBy = { fighter: i, action: fighter.action };
    send(match, ball, i, pickFoeIndex(fighter), blow);
    tell(match, ball, 'punted');
  });
}

function comeBackOff(ball, { hop }) {
  Object.assign(ball, { isLive: false, vel: { x: -ball.vel.x * BODY_KEEPS, y: hop, z: -ball.vel.z * BODY_KEEPS } });
}

function meet(match, ball, blow) {
  if (!ball.isLive) return;
  const defender = listFoes(match, match.fighters[ball.owner])
    .find(foe => measureFromSpine(foe, ball.pos).gap < blow.radius + BODY_RADIUS && canBeHit(foe, blow));
  if (!defender) return;
  const move = ball.hits ? { ...blow, damage: blow.laterDamage } : blow;
  const source = sourceBehind(defender, ball.vel);
  const isParried = strike(match, { attacker: match.fighters[ball.owner], defender, move, power: 0, source });
  if (isParried) {
    send(match, ball, match.fighters.indexOf(defender), ball.owner, blow);
    return;
  }
  ball.hits++;
  comeBackOff(ball, blow);
}

// one tick of it; false when it is over
export function advanceBall(match, ball, blow) {
  ball.age++;
  fall(match, ball, blow);
  takeKicks(match, ball, blow);
  meet(match, ball, blow);
  if (ball.hits < blow.hits && ball.age < blow.life) return true;
  tell(match, ball, 'fizzle');
  return false;
}

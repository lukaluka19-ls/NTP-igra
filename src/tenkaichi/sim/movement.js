// Locked-on flight. A velocity is steered as { ahead, right, up }, measured along the fighter's heading:
// the way they face, except while flying past the opponent, when it holds until forward is let go.
// y is up and yaw 0 faces +z, so at yaw 0 a fighter's right is -x.

import { ACCELERATION, BODY_RADIUS, DASH_RISE_SPEED, DASH_SPEED, FLY_SPEED, MAX_TURN, PASS_RADIUS, RISE_SPEED } from './tuning.js';

const MIN_GAP = 2 * BODY_RADIUS;
const SAME_SPOT = 1e-6;
const TOUCHING = 1e-9;
const SEPARATION_PASSES = 4;

const aheadOf = yaw => ({ x: Math.sin(yaw), z: Math.cos(yaw) });
const rightOf = yaw => ({ x: -Math.cos(yaw), z: Math.sin(yaw) });

export function localizeVelocity({ vel, heading }) {
  const ahead = aheadOf(heading), right = rightOf(heading);
  return { ahead: vel.x * ahead.x + vel.z * ahead.z, right: vel.x * right.x + vel.z * right.z, up: vel.y };
}

export function storeVelocity(fighter, { ahead, right, up }) {
  const forwards = aheadOf(fighter.heading), sideways = rightOf(fighter.heading);
  fighter.vel.x = forwards.x * ahead + sideways.x * right;
  fighter.vel.y = up;
  fighter.vel.z = forwards.z * ahead + sideways.z * right;
}

const hasDirection = ({ x, y, z }) => x !== 0 || y !== 0 || z !== 0;
// a dash with no direction goes at the opponent
const aim = input => (input.dash && !hasDirection(input) ? { ...input, z: 1 } : input);

// decides, before a tick, whether forward still means towards the opponent
export function steer(fighter, opponent, input) {
  const isForward = aim(input).z > 0;
  const isLevel = Math.abs(opponent.pos.y - fighter.pos.y) < MIN_GAP;
  const isNear = Math.hypot(opponent.pos.x - fighter.pos.x, opponent.pos.z - fighter.pos.z) < PASS_RADIUS;
  fighter.passing = isForward && (fighter.passing || (isNear && !isLevel));
  if (!fighter.passing) fighter.heading = fighter.yaw;
}

export function keepHeading(fighter) {
  if (!fighter.passing) fighter.heading = fighter.yaw;
}

export function accelerate(velocity, input) {
  const { x, y, z } = aim(input);
  const topSpeed = input.dash ? DASH_SPEED : FLY_SPEED;
  const topRise = input.dash ? DASH_RISE_SPEED : RISE_SPEED;
  const reach = topSpeed / Math.max(1, Math.hypot(x, z));
  const gapAhead = z * reach - velocity.ahead;
  const gapRight = x * reach - velocity.right;
  const gap = Math.hypot(gapAhead, gapRight);
  // a fighter still faster than the top speed, as after a dash, brakes as hard as it sped up
  const stride = ACCELERATION * Math.max(topSpeed, Math.hypot(velocity.ahead, velocity.right));
  const share = gap > stride ? stride / gap : 1;
  return {
    ahead: share === 1 ? z * reach : velocity.ahead + gapAhead * share,
    right: share === 1 ? x * reach : velocity.right + gapRight * share,
    up: approach(velocity.up, y * topRise, ACCELERATION * Math.max(topRise, Math.abs(velocity.up))),
  };
}

function approach(value, target, stride) {
  const gap = target - value;
  return Math.abs(gap) > stride ? value + Math.sign(gap) * stride : target;
}

// moves one fighter for one tick, and stops the velocity at the ground, the ceiling and the opponent
export function fly(fighter, opponent, velocity, arena) {
  const towardsX = opponent.pos.x - fighter.pos.x, towardsZ = opponent.pos.z - fighter.pos.z;
  const distance = Math.hypot(towardsX, towardsZ);
  const height = fighter.pos.y + velocity.up;

  if (fighter.passing || distance < BODY_RADIUS) slide(fighter, velocity.ahead, velocity.right);
  else orbit(fighter, opponent, limitTurn(velocity.right / distance), velocity.ahead);
  fighter.pos.y = height;
  confine(fighter.pos, arena);
  if (fighter.pos.y !== height) velocity.up = 0;
  stopAt(fighter, opponent, velocity, arena);
}

// running into the opponent stops the one who moves, and leaves the other where they are
function stopAt(fighter, opponent, velocity, arena) {
  const { gap, direction } = measureGap(opponent, fighter);
  if (gap >= MIN_GAP - TOUCHING) return;
  shift(fighter.pos, direction, MIN_GAP - gap, arena);
  velocity.ahead = Math.min(velocity.ahead, 0);
  if (velocity.up * direction.y < 0) velocity.up = 0;
}

// close up, a sideways speed would swing round the opponent far too fast
const limitTurn = turn => Math.min(Math.max(turn, -MAX_TURN), MAX_TURN);

// turns about the opponent, so going sideways does not drift away
function orbit(fighter, opponent, turn, advance) {
  const towardsX = opponent.pos.x - fighter.pos.x, towardsZ = opponent.pos.z - fighter.pos.z;
  const cos = Math.cos(turn), sin = Math.sin(turn);
  const distance = Math.hypot(towardsX, towardsZ);
  const closing = (distance - advance) / distance;
  fighter.pos.x += towardsX - (towardsX * cos + towardsZ * sin) * closing;
  fighter.pos.z += towardsZ - (towardsZ * cos - towardsX * sin) * closing;
}

// too close to the opponent's spot to turn about it
function slide(fighter, advance, strafe) {
  const ahead = aheadOf(fighter.heading), right = rightOf(fighter.heading);
  fighter.pos.x += ahead.x * advance + right.x * strafe;
  fighter.pos.z += ahead.z * advance + right.z * strafe;
}

function confine(pos, arena) {
  const distance = Math.hypot(pos.x, pos.z);
  const pull = distance > arena.radius ? arena.radius / distance : 1;
  pos.x *= pull;
  pos.z *= pull;
  pos.y = Math.min(Math.max(pos.y, 0), arena.ceiling);
}

export function separate(first, second, arena) {
  const { gap, direction } = measureGap(first, second);
  if (gap >= MIN_GAP) return;
  const half = (MIN_GAP - gap) / 2;
  shift(second.pos, direction, half, arena);
  shift(first.pos, direction, -half, arena);
  makeUp(first, second, arena);
}

// whatever the arena stops one of them from giving, the other makes up, taking turns until they are clear
function makeUp(first, second, arena) {
  for (let pass = 0; pass < SEPARATION_PASSES; pass++) {
    holdOff(second, first, arena);
    holdOff(first, second, arena);
  }
}

function holdOff(mover, anchor, arena) {
  const { gap, direction } = measureGap(anchor, mover);
  if (gap < MIN_GAP) shift(mover.pos, direction, MIN_GAP - gap, arena);
}

// fighters on the very same point part along the way the first one faces
function measureGap(from, to) {
  const x = to.pos.x - from.pos.x, y = to.pos.y - from.pos.y, z = to.pos.z - from.pos.z;
  const gap = Math.hypot(x, y, z);
  if (gap < SAME_SPOT) return { gap, direction: { ...aheadOf(from.yaw), y: 0 } };
  return { gap, direction: { x: x / gap, y: y / gap, z: z / gap } };
}

function shift(pos, direction, length, arena) {
  pos.x += direction.x * length;
  pos.y += direction.y * length;
  pos.z += direction.z * length;
  confine(pos, arena);
}

export function face(fighter, opponent) {
  const towardsX = opponent.pos.x - fighter.pos.x, towardsZ = opponent.pos.z - fighter.pos.z;
  if (Math.hypot(towardsX, towardsZ) <= SAME_SPOT) return;
  const off = Math.atan2(towardsX, towardsZ) - fighter.yaw;
  fighter.yaw += limitTurn(Math.atan2(Math.sin(off), Math.cos(off)));
}

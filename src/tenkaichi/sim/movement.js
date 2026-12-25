// Locked-on flight. A velocity is steered as { ahead, right, up }, measured along the fighter's heading:
// the way they face, except while flying past the opponent, when it holds until forward is let go.
// Forward with no up or down leads at the opponent, height included. Also here: homing straight in on
// them during a blow or a chase, and the flight of a body that has been thrown. The arena's wall,
// ceiling, ground and rocks hold every body that is moved here.

import { MIN_GAP, aheadOf, dot, measureGap, rightOf, swing } from './body.js';
import { pushOffRocks, ramRocks } from './rocks.js';
import { STATES } from './states.js';
import {
  ACCELERATION, BODY_HEIGHT, BODY_RADIUS, DASH_RISE_SPEED, DASH_SPEED, FLY_SPEED, MAX_TURN, PASS_RADIUS, REST_SPEED, RISE_SPEED,
} from './tuning.js';

const SAME_SPOT = 1e-6;
const TOUCHING = 1e-9;
const SEPARATION_PASSES = 4;
const AT_THEM = 0.5;    // share of a rush's way that points at the other body for it to stop short of them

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

// decides, before a tick, whether forward has stopped meaning towards the opponent: it does when
// flying up or down takes you over or under them, and until forward is let go
export function steer(fighter, opponent, input) {
  const { y, z } = aim(input);
  const isLevel = Math.abs(opponent.pos.y - fighter.pos.y) < BODY_HEIGHT;
  const isNear = Math.hypot(opponent.pos.x - fighter.pos.x, opponent.pos.z - fighter.pos.z) < PASS_RADIUS;
  fighter.passing = z > 0 && (fighter.passing || (y !== 0 && isNear && !isLevel));
  keepHeading(fighter);
}

export function keepHeading(fighter) {
  if (!fighter.passing) fighter.heading = fighter.yaw;
}

// along the line to a spot level with the opponent and a body short of them, so that coming from
// above or below ends face to face and not on their head
function leadTo(fighter, opponent, speed) {
  const short = Math.hypot(opponent.pos.x - fighter.pos.x, opponent.pos.z - fighter.pos.z) - MIN_GAP;
  const rise = opponent.pos.y - fighter.pos.y;
  const length = Math.hypot(short, rise);
  const share = length < SAME_SPOT ? 0 : Math.min(speed, length) / length;
  return { ahead: short * share, up: rise * share, rise };
}

// a power-up makes flying and walking quicker, and what one wades in slower or quicker, but not the dash
const paceOf = (fighter, input) => (input.dash ? 1 : (fighter.boost?.speed ?? 1) * (fighter.wading?.pace ?? 1));

// the velocity asked for; rise: the climb left when leading at the opponent, else null
function wantVelocity(fighter, opponent, input) {
  const { x, y, z, dash } = input;
  const pace = paceOf(fighter, input);
  const reach = (dash ? DASH_SPEED : FLY_SPEED) * pace / Math.max(1, Math.hypot(x, z));
  const level = { ahead: z * reach, right: x * reach, up: y * (dash ? DASH_RISE_SPEED : RISE_SPEED) * pace, rise: null };
  if (fighter.passing || fighter.heavyHead > 0 || y !== 0 || z <= 0) return level;
  return { ...level, ...leadTo(fighter, opponent, z * reach) };
}

// never climbs or dives past the height being led to
const stopShort = (speed, rise) => (speed * rise > 0 && Math.abs(speed) > Math.abs(rise) ? rise : speed);

export function accelerate(fighter, opponent, input) {
  const asked = aim(input);
  const velocity = localizeVelocity(fighter);
  const wanted = wantVelocity(fighter, opponent, asked);
  const pace = paceOf(fighter, asked);
  const topSpeed = (asked.dash ? DASH_SPEED : FLY_SPEED) * pace;
  const topRise = (asked.dash ? DASH_RISE_SPEED : RISE_SPEED) * pace;
  const gapAhead = wanted.ahead - velocity.ahead;
  const gapRight = wanted.right - velocity.right;
  const gap = Math.hypot(gapAhead, gapRight);
  // a fighter still faster than the top speed, as after a dash, brakes as hard as it sped up
  const stride = ACCELERATION * Math.max(topSpeed, Math.hypot(velocity.ahead, velocity.right));
  const share = gap > stride ? stride / gap : 1;
  // a heavy head stops a climb or a dive at once
  const up = fighter.heavyHead > 0 ? 0 : approach(velocity.up, wanted.up, ACCELERATION * Math.max(topRise, Math.abs(velocity.up)));
  return {
    ahead: share === 1 ? wanted.ahead : velocity.ahead + gapAhead * share,
    right: share === 1 ? wanted.right : velocity.right + gapRight * share,
    up: wanted.rise === null ? up : stopShort(up, wanted.rise),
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
  const before = { ...fighter.pos };

  // one who is struck goes where the push sends them, whichever way they face and whoever they are locked on to
  const isPushed = STATES[fighter.state].helpless;
  if (isPushed || fighter.passing || distance < BODY_RADIUS) slide(fighter, velocity.ahead, velocity.right);
  else orbit(fighter, opponent, limitTurn(velocity.right / distance), velocity.ahead);
  fighter.pos.y = height;
  confine(fighter.pos, arena);
  if (fighter.pos.y !== height) velocity.up = 0;
  stopAt(fighter, opponent, before, velocity, arena);
}

// bodies that are not held apart: one carried, or one whose move runs over the other
const overlaps = (...fighters) => fighters.some(fighter => fighter.state === 'held' || Boolean(fighter.ability?.passes));

const isLeaving = ({ pos }, before, opponent) => measureGap({ pos }, opponent).gap >= measureGap({ pos: before }, opponent).gap;

// running into the opponent stops the one who moves, and leaves the other where they are
function stopAt(fighter, opponent, before, velocity, arena) {
  const { gap, direction } = measureGap(opponent, fighter);
  if (gap >= MIN_GAP - TOUCHING || overlaps(fighter, opponent)) return;
  if (STATES[fighter.state].helpless && isLeaving(fighter, before, opponent)) return;
  shift(fighter.pos, direction, MIN_GAP - gap, arena);
  // a rock can push them back in: then they stay where they were, and the other one is not pushed
  if (measureGap(opponent, fighter).gap < MIN_GAP - TOUCHING) Object.assign(fighter.pos, before);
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

// straight at the other body, height included, and never into it
export function home(fighter, opponent, speed, arena) {
  const { gap, direction } = measureGap(fighter, opponent);
  const stride = Math.max(0, Math.min(speed, gap - MIN_GAP));
  Object.assign(fighter.vel, { x: direction.x * stride, y: direction.y * stride, z: direction.z * stride });
  shift(fighter.pos, direction, stride, arena);
}

// a move's run at the other body. Without a rushTurn it homes in; with one it keeps its own way,
// which bends towards them by at most that much a tick, until it has gone by them: isPast. It stops
// short of them, unless it passes
export function rush(fighter, opponent, arena) {
  const data = fighter.ability;
  if (!data.rushTurn) {
    home(fighter, opponent, data.rush, arena);
    return;
  }
  const { gap, direction } = measureGap(fighter, opponent);
  data.way ??= direction;
  const bent = data.isPast ? null : swing(data.way, direction, data.rushTurn);
  data.isPast = !bent;
  data.way = bent ?? data.way;
  const isAtThem = !data.passes && dot(data.way, direction) > AT_THEM;
  const stride = isAtThem ? Math.max(0, Math.min(data.rush, gap - MIN_GAP)) : data.rush;
  Object.assign(fighter.vel, { x: data.way.x * stride, y: data.way.y * stride, z: data.way.z * stride });
  shift(fighter.pos, data.way, stride, arena);
}

// a thrown body keeps its own velocity, slowed by drag and pulled down, until the arena stops it
// true when the ground or a rock holds it up
export function coast(fighter, match) {
  const { drag, gravity, breaks } = STATES[fighter.state];
  const { pos, vel } = fighter;
  vel.x *= 1 - drag;
  vel.y *= 1 - drag;
  vel.z *= 1 - drag;
  if (pos.y > 0) vel.y -= gravity;
  const wanted = { x: pos.x + vel.x, y: pos.y + vel.y, z: pos.z + vel.z };
  Object.assign(pos, wanted);
  if (breaks) ramRocks(match, fighter);
  confine(pos, match.arena);
  if (pos.x !== wanted.x || pos.z !== wanted.z) vel.x = vel.z = 0;
  if (pos.y !== wanted.y) vel.y = 0;
  const isHeldUp = pos.y === 0 || pos.y > wanted.y;
  if (isHeldUp && Math.hypot(vel.x, vel.y, vel.z) < REST_SPEED) vel.x = vel.y = vel.z = 0;
  if (isHeldUp && fighter.bounce > 0) return bounceOff(fighter);
  return isHeldUp;
}

// one slammed down comes off the ground once, so it does not yet hold them up
function bounceOff(fighter) {
  fighter.vel.y = fighter.bounce;
  fighter.bounce = 0;
  return false;
}

function confine(pos, arena) {
  const distance = Math.hypot(pos.x, pos.z);
  const pull = distance > arena.radius ? arena.radius / distance : 1;
  pos.x *= pull;
  pos.z *= pull;
  pos.y = Math.min(Math.max(pos.y, 0), arena.ceiling);
  pushOffRocks(pos, arena.rocks);
}

// puts one who is held where the holder has them: the wall, floor and ceiling stop them, rocks do not
export function carry(fighter, pos, { radius, ceiling }) {
  Object.assign(fighter.pos, { x: pos.x, y: pos.y, z: pos.z });
  confine(fighter.pos, { radius, ceiling, rocks: [] });
}

const AXES = Object.freeze(['x', 'y', 'z']);

function keepBetween({ pos, vel }, axis, { low, high }) {
  const kept = Math.min(Math.max(pos[axis], low[axis]), high[axis]);
  if (kept === pos[axis]) return;
  pos[axis] = kept;
  vel[axis] = 0;
}

// keeps a body's feet between two corners, { low, high }, as closed walls would; the arena still has
// the last word
export function lockIn(fighter, box, arena) {
  AXES.forEach(axis => keepBetween(fighter, axis, box));
  confine(fighter.pos, arena);
}

export function separate(first, second, arena) {
  const { gap, direction } = measureGap(first, second);
  if (gap >= MIN_GAP || overlaps(first, second)) return;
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

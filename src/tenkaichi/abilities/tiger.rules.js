// Signature: a whistle, and a tiger runs in from behind the caster, pounces on the other one once,
// blocked or not, and runs off. It goes on by itself, so the caster is free early. It runs along
// the ground, over the rocks, and leaps at whoever it has got near, also one flying high above; it
// turns only so fast and not at all in the air, so a dash gets out of its way. The call, and the
// 10 it does, are those of the 2D game.

import { ABILITY_DAMAGE, CHEST_HEIGHT, perTick } from '../sim/tuning.js';
import { STATES } from '../sim/states.js';

export const CALL_AT = 8, LAST_TICK = 26;
export const RUN_LIMIT = 240;      // ticks it looks for a moment to leap before it gives up
export const POUNCE_TICKS = 14, FLEE_TICKS = 50;
const BEHIND = 1.6, BESIDE = 1.1;  // metres behind the caster and to his right, where it comes from
const RUN_SPEED = perTick(16), FLEE_SPEED = perTick(22);
const RUN_TURN = perTick(2);       // radians
const LEAP_FROM = 5;               // metres along the ground
const LEAP_AIM = 0.5;              // radians: no further off its way than this does it leap
const LEAP_SPEED = perTick(18), SHORTEST_LEAP = 12, LONGEST_LEAP = 36;    // ticks
const GRAVITY = 0.008;             // metres a tick, each tick
export const MIDDLE = 0.6;         // metres above its paws
const BITE = 0.6;                  // metres round its middle that it gets a body
const SUITS_FROM = 3;              // metres between the bodies: nearer, a blow lands before it is there
const MENACE_FROM = 16;            // metres: the computer answers one this near
const FROM_BACK = 2;               // metres: its blow comes from this far back along its way

const POUNCE = Object.freeze({
  damage: ABILITY_DAMAGE.signature, stun: 26, push: perTick(10), blockstun: 24, guardDamage: 30,
});

const isTiger = owner => thing => thing.key === 'tiger' && thing.owner === owner;
const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));
const ahead = yaw => ({ x: Math.sin(yaw), z: Math.cos(yaw) });

// the nearest spot to there that is inside the wall
function confine(x, z, radius) {
  const share = Math.min(1, radius / Math.hypot(x, z));
  return { x: x * share, z: z * share };
}

// the height of the ground there, or of the rock it runs over
function findFooting(rocks, x, z) {
  const heights = rocks.filter(rock => rock.health > 0).map(({ pos, radius }) => {
    const rise = radius ** 2 - (x - pos.x) ** 2 - (z - pos.z) ** 2;
    return rise > 0 ? pos.y + Math.sqrt(rise) : 0;
  });
  return Math.max(0, ...heights);
}

// takes the place of one still about
function call(cast) {
  const { match, me } = cast;
  const owner = match.fighters.indexOf(me);
  match.things = match.things.filter(thing => !isTiger(owner)(thing));
  const way = ahead(me.yaw);
  const { x, z } = confine(me.pos.x - way.x * BEHIND - way.z * BESIDE, me.pos.z - way.z * BEHIND + way.x * BESIDE,
    match.arena.radius);
  cast.leave({ pos: { x, y: findFooting(match.arena.rocks, x, z), z }, vel: { x: 0, y: 0, z: 0 }, yaw: me.yaw, phase: 'run', since: 0 });
}

function turnTo(tiger, phase) {
  Object.assign(tiger, { phase, since: tiger.age });
}

function move(tiger, x, y, z) {
  tiger.vel = { x: x - tiger.pos.x, y: y - tiger.pos.y, z: z - tiger.pos.z };
  tiger.pos = { x, y, z };
}

function step(tiger, { rocks, radius }, speed) {
  const way = ahead(tiger.yaw);
  const { x, z } = confine(tiger.pos.x + way.x * speed, tiger.pos.z + way.z * speed, radius);
  move(tiger, x, findFooting(rocks, x, z), z);
}

// the arc that takes its middle to where their chest is now
function leap(cast, tiger) {
  const { pos } = cast.foe;
  const x = pos.x - tiger.pos.x, z = pos.z - tiger.pos.z;
  const y = pos.y + CHEST_HEIGHT - MIDDLE - tiger.pos.y;
  const ticks = Math.min(LONGEST_LEAP, Math.max(SHORTEST_LEAP, Math.round(Math.hypot(x, y, z) / LEAP_SPEED)));
  tiger.vel = { x: x / ticks, y: y / ticks + GRAVITY * (ticks + 1) / 2, z: z / ticks };
  tiger.yaw = Math.atan2(x, z);
  turnTo(tiger, 'leap');
  cast.report('leapt', tiger.pos);
}

function run(cast, tiger) {
  const { foe, match } = cast;
  const x = foe.pos.x - tiger.pos.x, z = foe.pos.z - tiger.pos.z;
  const off = wrap(Math.atan2(x, z) - tiger.yaw);
  tiger.yaw += Math.min(RUN_TURN, Math.max(-RUN_TURN, off));
  step(tiger, match.arena, RUN_SPEED);
  const isInPlace = Math.hypot(x, z) < LEAP_FROM && Math.abs(off) < LEAP_AIM;
  if (isInPlace && !STATES[foe.state].untouchable) leap(cast, tiger);
  else if (tiger.age - tiger.since >= RUN_LIMIT) turnTo(tiger, 'flee');
  return true;
}

const middleOf = ({ x, y, z }) => ({ x, y: y + MIDDLE, z });

// it pounces on the first touch, blocked or not
function bite(cast, tiger) {
  if (!cast.touches(middleOf(tiger.pos), BITE)) return;
  const way = ahead(tiger.yaw);
  const from = { pos: { x: tiger.pos.x - way.x * FROM_BACK, y: cast.foe.pos.y, z: tiger.pos.z - way.z * FROM_BACK }, yaw: tiger.yaw };
  if (cast.strike({ ...POUNCE, from })) turnTo(tiger, 'pounce');
}

function fly(cast, tiger) {
  const { match } = cast;
  const { pos, vel } = tiger;
  const fall = vel.y - GRAVITY;
  const { x, z } = confine(pos.x + vel.x, pos.z + vel.z, match.arena.radius);
  const footing = findFooting(match.arena.rocks, x, z);
  const y = Math.min(match.arena.ceiling, Math.max(footing, pos.y + fall));
  tiger.pos = { x, y, z };
  tiger.vel = { x: vel.x, y: fall, z: vel.z };
  if (y === footing && fall < 0) turnTo(tiger, 'flee');    // missed
  else bite(cast, tiger);
  return true;
}

// hangs on them a moment, then turns tail
function pounce(cast, tiger) {
  if (tiger.age - tiger.since < POUNCE_TICKS) return true;
  tiger.yaw = wrap(tiger.yaw + Math.PI);
  turnTo(tiger, 'flee');
  return true;
}

// false once it is gone, as it is at the wall
function flee(cast, tiger) {
  const { rocks, radius } = cast.match.arena;
  const way = ahead(tiger.yaw);
  const x = tiger.pos.x + way.x * FLEE_SPEED, z = tiger.pos.z + way.z * FLEE_SPEED;
  const spot = confine(x, z, radius);
  const footing = findFooting(rocks, spot.x, spot.z);
  move(tiger, spot.x, Math.max(footing, tiger.pos.y - FLEE_SPEED), spot.z);
  return tiger.age - tiger.since < FLEE_TICKS && Math.hypot(x, z) <= radius;
}

const PHASES = Object.freeze({ run, leap: fly, pounce, flee });

export const tiger = Object.freeze({
  suits: ({ match, me, foe, reach }) =>
    reach >= SUITS_FROM && !STATES[foe.state].untouchable && !match.things.some(isTiger(match.fighters.indexOf(me))),
  // for the computer: it comes at them, and whether it is near enough to answer
  charges: true,
  menaces: (thing, { pos }) => (thing.phase === 'run' || thing.phase === 'leap')
    && Math.hypot(pos.x - thing.pos.x, pos.z - thing.pos.z) < MENACE_FROM,
  update(cast) {
    if (cast.tick === CALL_AT) call(cast);
    return cast.tick >= LAST_TICK;
  },
  linger: (cast, thing) => PHASES[thing.phase](cast, thing),
});

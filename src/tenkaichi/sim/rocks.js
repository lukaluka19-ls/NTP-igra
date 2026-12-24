// The rocks of the arena: balls that bodies and shots cannot pass, and that hard hits break.
// A body slides round one, or stands on it when it comes from above. A broken rock stays in the
// list at no health, so that a rock keeps its index.

import { measureFromSpine } from './body.js';
import { createRandom } from './random.js';
import {
  ARENA_RADIUS, BODY_RADIUS, RAM_DAMAGE, RAM_SPEED, ROCK_COUNT, ROCK_HEALTH, ROCK_LARGEST, ROCK_REACH, ROCK_SMALLEST,
  ROCK_SPACE, ROCK_TOP, SLIDE_SWIRL, START_CLEARANCE, START_GAP,
} from './tuning.js';

const TOUCHING = 1e-9;
const TRIES = 1000;
const START_POINTS = [-START_GAP / 2, START_GAP / 2].map(z => ({ x: 0, z }));

const measureLevel = (from, to) => Math.hypot(from.x - to.x, from.z - to.z);
const isStanding = rock => rock.health > 0;

export const copyRocks = rocks => rocks.map(({ pos, radius, health }) => ({ pos: { ...pos }, radius, health }));

// inside the wall, and clear of the start points and of the other rocks
function hasRoom(rock, rocks, arenaRadius) {
  const { pos, radius } = rock;
  const isInside = Math.hypot(pos.x, pos.z) + radius + ROCK_SPACE <= arenaRadius;
  const isOffStart = START_POINTS.every(point => measureLevel(pos, point) >= radius + START_CLEARANCE);
  const isApart = rocks.every(other => measureLevel(pos, other.pos) >= radius + other.radius + ROCK_SPACE);
  return isInside && isOffStart && isApart;
}

function drawRock(random, reach) {
  const angle = random() * Math.PI * 2, distance = Math.sqrt(random()) * reach;    // even over the disc
  const radius = ROCK_SMALLEST + random() * (ROCK_LARGEST - ROCK_SMALLEST);
  return { pos: { x: Math.cos(angle) * distance, y: 0, z: Math.sin(angle) * distance }, radius, health: ROCK_HEALTH };
}

// where the rocks of a match lie: the same for the same seed; fewer where there is no room
export function scatterRocks(seed, arenaRadius = ARENA_RADIUS) {
  const random = createRandom(seed);
  const reach = Math.min(ROCK_REACH, arenaRadius);
  const rocks = [];
  for (let tries = 0; rocks.length < ROCK_COUNT && tries < TRIES; tries++) {
    const rock = drawRock(random, reach);
    if (hasRoom(rock, rocks, arenaRadius)) rocks.push(rock);
  }
  return rocks;
}

// how deep the body at pos is in the rock, and the way out from the rock's middle
function measureContact(pos, rock) {
  const offset = measureFromSpine({ pos }, rock.pos);
  const reach = rock.radius + BODY_RADIUS;
  return { offset, reach, depth: reach - offset.gap };
}

function pushOff(pos, rock) {
  const { offset, reach, depth } = measureContact(pos, rock);
  if (depth <= TOUCHING) return;
  if (offset.y > offset.gap * ROCK_TOP) {
    pos.y += Math.sqrt(reach ** 2 - offset.x ** 2 - offset.z ** 2) - offset.y;
    return;
  }
  const angle = Math.atan2(offset.x, offset.z) + SLIDE_SWIRL * depth / reach;
  const level = Math.sqrt(reach ** 2 - offset.y ** 2);
  pos.x = rock.pos.x + Math.sin(angle) * level;
  pos.z = rock.pos.z + Math.cos(angle) * level;
}

export function pushOffRocks(pos, rocks) {
  rocks.filter(isStanding).forEach(rock => pushOff(pos, rock));
}

export function damageRock(match, rock, damage) {
  if (damage <= 0) return;
  rock.health -= damage;
  if (isStanding(rock)) return;
  match.events.push({ type: 'rockBroken', rock: match.arena.rocks.indexOf(rock), pos: { ...rock.pos } });
}

// only what comes into a rock fast breaks it, not what lies or slides against it
export function ramRocks(match, { pos, vel }) {
  for (const rock of match.arena.rocks.filter(isStanding)) {
    const { offset, depth } = measureContact(pos, rock);
    const inward = -(vel.x * offset.x + vel.y * offset.y + vel.z * offset.z) / offset.gap;
    if (depth > TOUCHING && inward >= RAM_SPEED) damageRock(match, rock, RAM_DAMAGE);
  }
}

// the first rock that a ball of this radius at this point is in
export function findRockAt(rocks, point, radius) {
  return rocks.find(rock => isStanding(rock)
    && Math.hypot(point.x - rock.pos.x, point.y - rock.pos.y, point.z - rock.pos.z) < rock.radius + radius);
}

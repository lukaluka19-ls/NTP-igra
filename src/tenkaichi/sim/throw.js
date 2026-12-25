// The throw: melee and kick pressed within THROW_PRESS_WINDOW of each other. It reaches only close up and
// takes a guard as readily as not; it misses a body that is flying or down, and a miss has a long recovery.
// Held, they are thrown after holdTicks, unless in the first escapeTicks they press the same, which knocks
// the two apart. So does one who was reaching for a throw as well. All fighters are looked at before any
// is taken, so that none goes first.

import { aheadOf, isInFront, measureReach, MIN_GAP } from './body.js';
import { canHold, drop } from './casting.js';
import { endCombo, endJuggle, enter, startAttack } from './fighter.js';
import { listInWay, push, report, strike, stun } from './hits.js';
import { lengthOf } from './moves.js';
import { carry } from './movement.js';
import { pushOffRocks } from './rocks.js';
import { THROW, THROW_PRESS_WINDOW } from './tuning.js';

const HELD_GAP = 0.1;    // metres between the two bodies while one holds the other

const THROWN = Object.freeze({ damage: THROW.damage, launch: THROW.speed, push: 0, guardDamage: 0 });

export function notePresses(tick, fighter, { melee, kick }) {
  if (melee) fighter.meleeTick = tick;
  if (kick) fighter.kickTick = tick;
}

// one of the two went down now, and the other no longer ago than the window
const isAsked = (tick, { meleeTick, kickTick }, { melee, kick }) => (melee || kick)
  && tick - meleeTick <= THROW_PRESS_WINDOW && tick - kickTick <= THROW_PRESS_WINDOW;

// with the guard held the two are what they were: the shove, or only a block
export function tryThrow(tick, fighter, input) {
  if (input.block || !isAsked(tick, fighter, input)) return false;
  startAttack(fighter, 'throw', 'throw');
  return true;
}

// reaching: not yet held or given up
const isReaching = ({ state, attack }) => state === 'throw' && !attack.hasHit && !attack.isHolding
  && attack.tick < THROW.startup + THROW.active;

// after a miss the whole of its recovery, after a throw only its follow through
export function isThrowOver({ isHolding, grabbedAt, tick }) {
  if (isHolding) return false;
  return tick >= (grabbedAt === undefined ? lengthOf(THROW) : grabbedAt + THROW.holdTicks + THROW.follow);
}

function canTake(thrower, victim) {
  if (!isReaching(thrower) || thrower.attack.tick < THROW.startup) return false;
  const isThere = measureReach(thrower, victim) <= THROW.reach && isInFront(thrower, victim);
  return isThere && canHold(victim, false);
}

// [thrower, victim]: the one it is meant for, or another in reach
export function findThrows(match) {
  return match.fighters
    .map(thrower => [thrower, listInWay(match, thrower).find(foe => canTake(thrower, foe))])
    .filter(([, victim]) => victim);
}

const faceTo = (from, to) => Math.atan2(to.pos.x - from.pos.x, to.pos.z - from.pos.z);

// face to face, the held one right in front and level with the thrower
function hold(match, thrower, victim) {
  thrower.yaw = faceTo(thrower, victim);
  const ahead = aheadOf(thrower.yaw), gap = MIN_GAP + HELD_GAP;
  const spot = { x: thrower.pos.x + ahead.x * gap, y: thrower.pos.y, z: thrower.pos.z + ahead.z * gap };
  enter(victim, 'held');
  victim.heldBy = match.fighters.indexOf(thrower);
  carry(victim, spot, match.arena);
  Object.assign(victim.vel, { x: 0, y: 0, z: 0 });
  Object.assign(thrower.vel, { x: 0, y: 0, z: 0 });
  victim.yaw = faceTo(victim, thrower);
  Object.assign(thrower.attack, { isHolding: true, grabbedAt: thrower.attack.tick, victim: match.fighters.indexOf(victim) });
  report(match, 'grabbed', thrower);
}

// both knocked apart and as long about it, with no combo left over
function breakApart(match, first, second, breaker) {
  [first, second].forEach(fighter => {
    if (fighter.state === 'held') drop(fighter, match.arena);
    stun(fighter, THROW.breakStun);
    endCombo(fighter);
    endJuggle(fighter);
    pushOffRocks(fighter.pos, match.arena.rocks);
  });
  push(first, second, THROW.breakSpeed);
  push(second, first, THROW.breakSpeed);
  report(match, 'throwBroke', breaker);
}

// pairs: [thrower, victim] as findThrows has them. One who was reaching too has pressed the same: broken
export function landThrows(match, pairs) {
  const engaged = new Set();    // each is in one hold at most
  pairs.forEach(pair => {
    if (pair.some(fighter => engaged.has(fighter))) return;
    pair.forEach(fighter => engaged.add(fighter));
    const [thrower, victim] = pair;
    if (isReaching(victim)) breakApart(match, thrower, victim, victim);
    else hold(match, thrower, victim);
  });
}

function toss(match, thrower, victim) {
  Object.assign(thrower.attack, { isHolding: false, hasHit: true });
  strike(match, { attacker: thrower, defender: victim, move: THROWN, power: 0, source: thrower });
}

// the holds under way: broken, ended by the throw, or over because something else has taken them
export function advanceThrows(match, inputs) {
  match.fighters.forEach((thrower, i) => {
    if (!thrower.attack?.isHolding) return;
    const { victim: index } = thrower.attack;
    const victim = match.fighters[index];
    if (victim.heldBy !== i) {
      thrower.attack.isHolding = false;
      return;
    }
    const held = thrower.attack.tick - thrower.attack.grabbedAt;
    if (held <= THROW.escapeTicks && isAsked(match.tick, victim, inputs[index])) breakApart(match, thrower, victim, victim);
    else if (held >= THROW.holdTicks) toss(match, thrower, victim);
  });
}

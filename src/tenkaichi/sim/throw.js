// The throw: melee and shot pressed within THROW_PRESS_WINDOW of each other. It reaches only close up and
// takes a guard as readily as not; it misses a body that is flying or down, and a miss has a long recovery.
// Held, they are thrown after holdTicks, unless in the first escapeTicks they press the same, which knocks
// the two apart. So does one who was reaching for a throw as well. Both fighters are looked at before either
// is taken, so that neither goes first.

import { aheadOf, isInFront, measureReach, MIN_GAP } from './body.js';
import { canHold, drop } from './casting.js';
import { enter, startAttack } from './fighter.js';
import { push, report, strike, stun } from './hits.js';
import { lengthOf } from './moves.js';
import { carry } from './movement.js';
import { pushOffRocks } from './rocks.js';
import { THROW, THROW_PRESS_WINDOW } from './tuning.js';

const HELD_GAP = 0.1;    // metres between the two bodies while one holds the other

const THROWN = Object.freeze({ damage: THROW.damage, launch: THROW.speed, push: 0, guardDamage: 0 });

export function notePresses(tick, fighter, { melee, shot }) {
  if (melee) fighter.meleeTick = tick;
  if (shot) fighter.shotTick = tick;
}

// one of the two went down now, and the other no longer ago than the window
const isAsked = (tick, { meleeTick, shotTick }, { melee, shot }) => (melee || shot)
  && tick - meleeTick <= THROW_PRESS_WINDOW && tick - shotTick <= THROW_PRESS_WINDOW;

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
  return isThere && victim.state !== 'held' && canHold(victim, false);
}

export function findThrows([first, second]) {
  return [[first, second], [second, first]].filter(pair => canTake(...pair));
}

const faceTo = (from, to) => Math.atan2(to.pos.x - from.pos.x, to.pos.z - from.pos.z);

// face to face, the held one right in front and level with the thrower
function hold(match, thrower, victim) {
  thrower.yaw = faceTo(thrower, victim);
  const ahead = aheadOf(thrower.yaw), gap = MIN_GAP + HELD_GAP;
  const spot = { x: thrower.pos.x + ahead.x * gap, y: thrower.pos.y, z: thrower.pos.z + ahead.z * gap };
  enter(victim, 'held');
  carry(victim, spot, match.arena);
  Object.assign(victim.vel, { x: 0, y: 0, z: 0 });
  Object.assign(thrower.vel, { x: 0, y: 0, z: 0 });
  victim.yaw = faceTo(victim, thrower);
  Object.assign(thrower.attack, { isHolding: true, grabbedAt: thrower.attack.tick });
  report(match, 'grabbed', thrower);
}

// both knocked apart and as long about it, with no combo left over
function breakApart(match, first, second, breaker) {
  [first, second].forEach(fighter => {
    if (fighter.state === 'held') drop(fighter, match.arena);
    stun(fighter, THROW.breakStun);
    Object.assign(fighter, { combo: { hits: 0, damage: 0 }, comboDrain: 0, chases: 0 });
    pushOffRocks(fighter.pos, match.arena.rocks);
  });
  push(first, second, THROW.breakSpeed);
  push(second, first, THROW.breakSpeed);
  report(match, 'throwBroke', breaker);
}

// pairs: [thrower, victim] as findThrows has them. One who was reaching too has pressed the same: broken
export function landThrows(match, pairs) {
  const broken = pairs.find(([, victim]) => isReaching(victim));
  if (!broken) {
    pairs.forEach(([thrower, victim]) => hold(match, thrower, victim));
    return;
  }
  const [thrower, victim] = broken;
  breakApart(match, thrower, victim, victim);
}

function toss(match, thrower, victim) {
  Object.assign(thrower.attack, { isHolding: false, hasHit: true });
  strike(match, { attacker: thrower, defender: victim, move: THROWN, power: 0, source: thrower });
}

// the holds under way: broken, ended by the throw, or over because something else has taken them
export function advanceThrows(match, inputs) {
  match.fighters.forEach((thrower, i) => {
    if (!thrower.attack?.isHolding) return;
    const victim = match.fighters[1 - i];
    if (victim.state !== 'held') {
      thrower.attack.isHolding = false;
      return;
    }
    const held = thrower.attack.tick - thrower.attack.grabbedAt;
    if (held <= THROW.escapeTicks && isAsked(match.tick, victim, inputs[1 - i])) breakApart(match, thrower, victim, victim);
    else if (held >= THROW.holdTicks) toss(match, thrower, victim);
  });
}

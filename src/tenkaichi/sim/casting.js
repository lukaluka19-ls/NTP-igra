// The signature and super moves as the sim runs them. What each one does is in its rules file (see
// abilities/rules.js); here is how one begins, what it is given to act with (a cast), and what can
// outlive it: the things it leaves in match.things and its hold on the other fighter.

import { findRules } from '../abilities/rules.js';
import { isInFront, measureFromSpine, measureReach } from './body.js';
import { enter, rest } from './fighter.js';
import { canBeHit, isGuarded, report, soak, strikeBody } from './hits.js';
import { IDLE_INPUT } from './input.js';
import { carry, lockIn } from './movement.js';
import { spawnShot } from './shots.js';
import { pushOffRocks } from './rocks.js';
import { STATES } from './states.js';
import { BODY_RADIUS, ENERGY_COSTS } from './tuning.js';

const SLOTS = Object.freeze(['super', 'signature']);    // the one that wins when both are asked for first

export const canCast = (fighter, slot) => fighter.energy >= ENERGY_COSTS[slot];

// the slot the input asks for and the fighter can pay for, or null
export const pickCast = (fighter, input) => SLOTS.find(slot => input[slot] && canCast(fighter, slot)) ?? null;

export function startCast(fighter, slot) {
  const key = fighter.abilities[slot];
  const { braces = false, spins = false, passes = false, control = 0, rushes = false, grips = false } = findRules(key, slot);
  fighter.energy -= ENERGY_COSTS[slot];
  enter(fighter, slot);
  if (spins) fighter.burn = null;    // one who starts to spin shakes it off
  // the flags are data, so that a move can change them as it goes
  fighter.ability = { key, slot, braces, spins, passes, control, rush: 0, isComing: rushes, isGripping: grips };
}

function boost(match, fighter, key) {
  const { slot } = fighter.ability;
  const { doom, ...power } = findRules(key, slot).boost;
  fighter.boost = { ...power, key };
  if (doom && !match.isTraining) fighter.doom ||= doom;    // a second dose does not buy more time
  report(match, 'powerUp', fighter, { ability: key });
}

// two who began the same move on the same tick reach for each other at once
const isSameReach = (fighter, victim) => victim.ability?.key === fighter.ability.key && victim.stateTicks === fighter.stateTicks;

// taken hold of and turned to the holder: the other one can do nothing until the move lets go. One who
// is out of reach, spinning or thrown (unless the hold catches the flying) cannot be taken, nor one who
// reaches for the holder just so
function hold(fighter, victim, { catchesFlying = false } = {}) {
  const { untouchable, flying } = STATES[victim.state];
  const isOutOfIt = untouchable || (flying && !catchesFlying);
  if (isOutOfIt || victim.ability?.spins || isSameReach(fighter, victim)) return false;
  enter(victim, 'held');
  Object.assign(victim.vel, { x: 0, y: 0, z: 0 });
  victim.yaw = Math.atan2(fighter.pos.x - victim.pos.x, fighter.pos.z - victim.pos.z);
  fighter.ability.isHolding = true;
  return true;
}

// takes hold, unless their guard is up against it: then the blow `guarded` lands on the guard instead.
// Without one nothing guards against it. True when they are held
function seize(match, fighter, victim, guarded, strike, reachesFor) {
  if (!guarded || !isGuarded(match.tick, fighter, victim)) return hold(fighter, victim, reachesFor);
  strike(guarded);
  return false;
}

// ability: { key, slot } of the move; blows: a list that its blows are left in to land later, without one
// they land at once; input: what the caster asks for on this tick, nothing for a thing left behind
export function createCast(match, fighter, { key, slot }, blows = null, input = IDLE_INPUT) {
  const owner = match.fighters.indexOf(fighter);
  const foe = match.fighters[1 - owner];
  const land = blow => (blows ? blows.push([fighter, foe, blow]) : strikeBody(match, fighter, foe, blow));
  // a blow of the move, whatever the reach, which is for the move to measure; false when they cannot be hit
  const strike = blow => canBeHit(foe, blow) && Boolean(land(blow));
  const isHolding = () => Boolean(fighter.ability?.isHolding) && foe.state === 'held';
  return {
    match, me: fighter, foe, input,
    tick: fighter.stateTicks,    // into the move; a thing left behind has its own age
    data: fighter.ability,
    shoot: (name, bend) => spawnShot(match, owner, name, bend),
    // whether the other one is in front and no further than this between the two bodies
    inReach: metres => measureReach(fighter, foe) <= metres && isInFront(fighter, foe),
    // whether the other one's body is within radius of a point
    touches: (point, radius) => measureFromSpine(foe, point).gap < radius + BODY_RADIUS,
    // for the sounds, the HUD and the view; pos only where it did not happen at the caster
    report: (type, pos) => report(match, type, fighter, { ability: key, ...(pos && { pos: { ...pos } }) }),
    strike,
    boost: () => boost(match, fighter, key),
    seize: (guarded, reachesFor) => seize(match, fighter, foe, guarded, strike, reachesFor),
    soak: damage => soak(match, fighter, foe, damage),
    isHolding,
    carry: pos => { if (isHolding()) carry(foe, pos, match.arena); },
    lockIn: box => lockIn(foe, box, match.arena.rocks),
    leave: thing => match.things.push({ ...thing, key, slot, owner, age: 0 }),
    // what this move of theirs has left before
    takeBack: () => { match.things = match.things.filter(thing => thing.key !== key || thing.owner !== owner); },
  };
}

// what fills the arena about a fighter, or null: { key, pace, left }
function measureWading(things, fighter, index) {
  const about = things
    .map(thing => ({ key: thing.key, ...findRules(thing.key, thing.slot).wade?.(thing, index, fighter) }))
    .filter(water => water.pace);
  if (about.length === 0) return null;
  return about.reduce((all, water) => ({ key: all.key, pace: all.pace * water.pace, left: Math.max(all.left, water.left) }));
}

// before the bodies move, so that they go at the pace of where they are
export function wadeAll(match) {
  match.fighters.forEach((fighter, i) => { fighter.wading = measureWading(match.things, fighter, i); });
}

// false when the thing is over
function advanceThing(match, thing) {
  thing.age++;
  const { linger } = findRules(thing.key, thing.slot);
  return linger?.(createCast(match, match.fighters[thing.owner], thing), thing) ?? true;
}

export function lingerThings(match) {
  const things = match.things;
  match.things = [];    // a move may leave a new one meanwhile
  const kept = things.filter(thing => advanceThing(match, thing));
  match.things = [...kept, ...match.things];
}

// let go of without a blow: out of any rock they were carried into, then down from the air
function drop(fighter, { rocks }) {
  pushOffRocks(fighter.pos, rocks);
  if (fighter.pos.y > 0) enter(fighter, 'tumble');
  else rest(fighter);
}

// a hold lasts no longer than the move that has it, nor than the fight
export function freeHeld(match) {
  match.fighters.forEach((fighter, i) => {
    const isKept = !match.result && Boolean(match.fighters[1 - i].ability?.isHolding);
    if (fighter.state === 'held' && !isKept) drop(fighter, match.arena);
  });
}

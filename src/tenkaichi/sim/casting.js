// The signature and super moves as the sim runs them. What each one does is in its rules file (see
// abilities/rules.js); here is how one begins, what it is given to act with (a cast), and what can
// outlive it: the things it leaves in match.things and its hold on the other fighter.

import { findRules } from '../abilities/rules.js';
import { isInFront, measureFromSpine, measureReach } from './body.js';
import { enter, isInOvertime, rest } from './fighter.js';
import { canBeHit, isGuarded, report, soak, strikeBody } from './hits.js';
import { IDLE_INPUT } from './input.js';
import { carry, lockIn } from './movement.js';
import { spawnShot } from './shots.js';
import { pushOffRocks } from './rocks.js';
import { STATES } from './states.js';
import { BODY_RADIUS, ENERGY_COSTS } from './tuning.js';

const SLOTS = Object.freeze(['super', 'signature']);    // the one that wins when both are asked for first

export const canCast = (fighter, slot) => fighter.energy >= ENERGY_COSTS[slot] && !isInOvertime(fighter);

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

// one who is out of reach, spinning or thrown (unless the hold catches the flying) cannot be taken
export function canHold({ state, ability }, catchesFlying) {
  const { untouchable, flying } = STATES[state];
  return !untouchable && (!flying || catchesFlying) && !ability?.spins;
}

// taken hold of and turned to the holder: the other one can do nothing until the move lets go
function hold(fighter, victim) {
  enter(victim, 'held');
  Object.assign(victim.vel, { x: 0, y: 0, z: 0 });
  victim.yaw = Math.atan2(fighter.pos.x - victim.pos.x, fighter.pos.z - victim.pos.z);
  fighter.ability.isHolding = true;
}

// A grab: { fighter, victim, guarded, catchesFlying, then }. It takes hold, unless their guard is up
// against it: then the blow `guarded` lands on the guard instead. Without one nothing guards against it.
// then(outcome): 'held', 'missed', or 'clashed' with a grab of theirs. True when they are held
function settleGrab(match, { fighter, victim, guarded, catchesFlying, then }) {
  const isInReach = canHold(victim, catchesFlying);
  const isStopped = isInReach && Boolean(guarded) && isGuarded(match.tick, fighter, victim);
  const isHeld = isInReach && !isStopped;
  if (isStopped) strikeBody(match, fighter, victim, guarded);
  if (isHeld) hold(fighter, victim);
  then(isHeld ? 'held' : 'missed');
  return isHeld;
}

// what the moves of one tick have coming once both fighters have acted
export const createPending = () => ({ blows: [], grabs: [] });

// Grabs are settled together, so that neither fighter goes first: each is judged on how the two stand
// after both have acted, and two that would connect cancel each other. Returns, by fighter, the blow
// under way that being held has cut off, which is still to have its tick
export function settleGrabs(match, grabs) {
  const connecting = grabs.filter(({ victim, catchesFlying }) => canHold(victim, catchesFlying));
  const cutOff = match.fighters.map(({ attack }) => attack);
  grabs.filter(grab => !connecting.includes(grab)).forEach(grab => grab.then('missed'));
  if (connecting.length > 1) connecting.forEach(grab => grab.then('clashed'));
  else connecting.forEach(grab => settleGrab(match, grab));
  return match.fighters.map((fighter, i) => (fighter.state === 'held' ? cutOff[i] : null));
}

// ability: { key, slot } of the move; pending: where its blows and grabs are left to be settled later,
// without it they are at once; input: what the caster asks for on this tick, nothing for a thing left behind
export function createCast(match, fighter, { key, slot }, pending = null, input = IDLE_INPUT) {
  const owner = match.fighters.indexOf(fighter);
  const foe = match.fighters[1 - owner];
  const land = blow => (pending ? pending.blows.push([fighter, foe, blow]) : strikeBody(match, fighter, foe, blow));
  // true when they are held at once; one that is left for later answers through then alone
  const seize = ({ guarded = null, catchesFlying = false, then = () => {} } = {}) => {
    const grab = { fighter, victim: foe, guarded, catchesFlying, then };
    if (!pending) return settleGrab(match, grab);
    pending.grabs.push(grab);
    return false;
  };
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
    seize,
    soak: damage => soak(match, fighter, foe, damage),
    isHolding,
    carry: pos => { if (isHolding()) carry(foe, pos, match.arena); },
    lockIn: box => lockIn(foe, box, match.arena),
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
export function drop(fighter, { rocks }) {
  pushOffRocks(fighter.pos, rocks);
  if (fighter.pos.y > 0) enter(fighter, 'tumble');
  else rest(fighter);
}

// by a move of theirs, or about to throw
const isHolder = ({ ability, attack }) => Boolean(ability?.isHolding || attack?.isHolding);

// a hold lasts no longer than the move or the throw that has it, nor than the fight
export function freeHeld(match) {
  match.fighters.forEach((fighter, i) => {
    const isKept = !match.result && isHolder(match.fighters[1 - i]);
    if (fighter.state === 'held' && !isKept) drop(fighter, match.arena);
  });
}

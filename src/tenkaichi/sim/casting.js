// The signature and super moves as the sim runs them. What each one does is in its rules file (see
// abilities/rules.js); here is how one begins, what it is given to act with (a cast), and what can
// outlive it: the things it leaves in match.things and its hold on the other fighter.

import { findRules } from '../abilities/rules.js';
import { isInFront, measureFromSpine, measureReach } from './body.js';
import { enter, rest } from './fighter.js';
import { canBeHit, report, strikeBody } from './hits.js';
import { IDLE_INPUT } from './input.js';
import { carry } from './movement.js';
import { spawnShot } from './shots.js';
import { STATES } from './states.js';
import { BODY_RADIUS, ENERGY_COSTS } from './tuning.js';

const SLOTS = Object.freeze(['super', 'signature']);    // the one that wins when both are asked for first

export const canCast = (fighter, slot) => fighter.energy >= ENERGY_COSTS[slot];

// the slot the input asks for and the fighter can pay for, or null
export const pickCast = (fighter, input) => SLOTS.find(slot => input[slot] && canCast(fighter, slot)) ?? null;

export function startCast(fighter, slot) {
  const key = fighter.abilities[slot];
  const { braces = false, spins = false, passes = false, control = 0, rushes = false } = findRules(key, slot);
  fighter.energy -= ENERGY_COSTS[slot];
  enter(fighter, slot);
  if (spins) fighter.burn = null;    // one who starts to spin shakes it off
  // the flags are data, so that a move can change them as it goes
  fighter.ability = { key, slot, braces, spins, passes, control, rush: 0, isComing: rushes };
}

function boost(match, fighter, key) {
  const { slot } = fighter.ability;
  const { doom, ...power } = findRules(key, slot).boost;
  fighter.boost = { ...power, key };
  if (doom) fighter.doom ||= doom;    // a second dose does not buy more time
  report(match, 'powerUp', fighter, { ability: key });
}

// taken hold of: the other one can do nothing until the move lets go
function hold(victim) {
  const { untouchable, flying } = STATES[victim.state];
  if (untouchable || flying) return false;
  enter(victim, 'held');
  Object.assign(victim.vel, { x: 0, y: 0, z: 0 });
  return true;
}

// ability: { key, slot } of the move; input: the caster's this tick
export function createCast(match, fighter, { key, slot }, input = IDLE_INPUT) {
  const owner = match.fighters.indexOf(fighter);
  const foe = match.fighters[1 - owner];
  return {
    match, me: fighter, foe, input,
    tick: fighter.stateTicks,    // into the move; a thing left behind has its own age
    data: fighter.ability,
    shoot: (name, rise) => spawnShot(match, owner, name, rise),
    // whether the other one is in front and no further than this between the two bodies
    inReach: metres => measureReach(fighter, foe) <= metres && isInFront(fighter, foe),
    // whether the other one's body is within radius of a point
    touches: (point, radius) => measureFromSpine(foe, point).gap < radius + BODY_RADIUS,
    // for the sounds, the HUD and the view; pos only where it did not happen at the caster
    report: (type, pos) => report(match, type, fighter, { ability: key, ...(pos && { pos: { ...pos } }) }),
    // a blow of the move, whatever the reach, which is for the move to measure; false when they cannot be hit
    strike: blow => canBeHit(foe, blow) && strikeBody(match, fighter, foe, blow),
    boost: () => boost(match, fighter, key),
    hold: () => hold(foe),
    carry: pos => carry(foe, pos, match.arena),    // only for the one held
    leave: thing => match.things.push({ ...thing, key, slot, owner, age: 0 }),
  };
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

function drop(fighter) {
  if (fighter.pos.y > 0) enter(fighter, 'tumble');
  else rest(fighter);
}

// a hold lasts no longer than the move that has it, nor than the fight
export function freeHeld(match) {
  match.fighters.forEach((fighter, i) => {
    const isKept = !match.result && STATES[match.fighters[1 - i].state].casts;
    if (fighter.state === 'held' && !isKept) drop(fighter);
  });
}

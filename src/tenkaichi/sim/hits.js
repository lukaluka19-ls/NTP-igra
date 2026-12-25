// Which blows reach their target this tick, and what a blow or a shot does to whoever it meets.
// strike takes { attacker, defender, move, power, source }; source is where it comes from, which
// decides the side that is hit and the way they are thrown. A move with isAbility is a signature's or
// a super's: it gives its user no energy and no power-up changes it. A blow without a launch stuns,
// with daze (ticks) and dazeHits it dazes, and it can leave the things ailments.js lists. One that
// grazes only costs health. One held stays held, unless the blow releases them: then it dazes or staggers.
// Three answers are here too: REPLY ALL, to an answerable chase blow, VANISH, out of the way of a melee
// blow, and what PERSONAL SPACE does to whom it meets. A blow sends them the way it came, height included,
// unless it, or its move, has a way: 'up', 'down', 'left' or 'right' of the attacker.

import { afflict } from './ailments.js';
import { aheadOf, isInFront, measureReach, rightOf } from './body.js';
import { countMaxChases, enter, rest } from './fighter.js';
import { MOVES, isActive } from './moves.js';
import { carry } from './movement.js';
import { pushOffRocks } from './rocks.js';
import { STATES } from './states.js';
import { foeOf, isOut, listFoes } from './teams.js';
import {
  BODY_HEIGHT, CHIP_SHARE, COMBO_DAMAGE, DAZE_AGAIN_TICKS, DAZE_END_SPEED, DAZE_TICKS, DEAD_STAGGER, ENERGY_PER_DAMAGE_DEALT,
  ENERGY_COSTS, ENERGY_PER_DAMAGE_TAKEN, GROUND_LIFT, KO_SPEED, MAX_ENERGY, MAX_GUARD, PERFECT_STUN, PERFECT_TICKS,
  REPLY_GAP, REPLY_STUN, SHOVE, SLAM_BOUNCE, SLAM_PITCH, SMASH_DOWN_PITCH, SMASH_SIDE_TURN, SMASH_UP_PITCH, SPIN_DAMAGE_TAKEN,
  STEEPEST_LAUNCH, VANISH,
} from './tuning.js';

const SOURCE_BACK = 2;    // metres: a shot hits and throws as a blow from this far back along its path
const NO_HEALTH = 1e-6;   // less than this is what adding up shares of a damage leaves, not health

// where a thing flying this way comes from, for whoever it meets: the side it hits, and the way they go
export function sourceBehind({ pos }, vel) {
  const share = SOURCE_BACK / Math.hypot(vel.x, vel.y, vel.z);
  return { pos: { x: pos.x - vel.x * share, y: pos.y - vel.y * share, z: pos.z - vel.z * share }, yaw: Math.atan2(vel.x, vel.z) };
}

export function canBeHit(fighter, move) {
  const { untouchable, flying } = STATES[fighter.state];
  return !untouchable && (!flying || Boolean(move.catchesFlying));
}

function reaches(attacker, defender, move) {
  return measureReach(attacker, defender) <= move.reach && isInFront(attacker, defender);
}

function findBlow(attacker, defender, attack) {
  if (!attack || attack.hasHit) return null;
  const move = MOVES[attack.name];
  if (!move || !isActive(move, attack.tick) || !canBeHit(defender, move) || !reaches(attacker, defender, move)) return null;
  return { attacker, defender, move, attack };
}

// whoever a fighter's blow can meet: the one it is meant for first, then the others in its way
export function listInWay(match, fighter) {
  const foe = foeOf(match, fighter);
  return [foe, ...listFoes(match, fighter).filter(other => other !== foe && !isOut(other))];
}

// All are looked at before any lands, so that two blows on the same tick trade. A blow meets one body.
// cutOff: by fighter, a blow that a grab of this tick has taken from them
export function findBlows(match, cutOff = []) {
  return match.fighters.map((fighter, i) => {
    const attack = fighter.attack ?? cutOff[i];
    return listInWay(match, fighter).map(foe => findBlow(fighter, foe, attack)).find(Boolean);
  }).filter(Boolean);
}

const stopAttacker = ({ attacker }) => Object.assign(attacker.vel, { x: 0, y: 0, z: 0 });

// all stop before any strikes, so that the stop of one does not wipe what the other's blow did to them
export function landBlows(match, blows) {
  blows.forEach(stopAttacker);
  blows.forEach(blow => landBlow(match, blow));
}

function landBlow(match, { attacker, defender, move, attack }) {
  attack.hasHit = true;
  if (canReply(match.tick, defender, move)) {
    replyAll(match, attacker, defender);
    return;
  }
  if (canVanish(match.tick, attacker, defender)) {
    vanish(match, attacker, defender);
    return;
  }
  const isParried = strike(match, { attacker, defender, move, power: attack.power, source: attacker, way: attack.way });
  if (isParried) stunParried(attacker);
}

// true when it was a perfect block, and the blow is for its sender to answer for
export function strike(match, blow) {
  const { defender, source } = blow;
  if (isOut(defender)) return false;    // another blow of this tick has already put them out
  if (isPerfect(match.tick, source, defender)) {
    report(match, 'perfect', defender);
    return true;
  }
  if (isBlocking(source, defender)) block(match, blow);
  else wound(match, blow);
  return false;
}

// a block tapped just now, and not by mashing
const isFreshTap = (tick, { isCleanTap, tapTick }) => isCleanTap && tick - tapTick < PERFECT_TICKS;

function isPerfect(tick, source, defender) {
  return isFreshTap(tick, defender) && Boolean(STATES[defender.state].canParry) && isInFront(defender, source);
}

const isBlocking = (source, defender) => Boolean(STATES[defender.state].blocks) && isInFront(defender, source);

// whether a blow from there would meet a guard, held or tapped just in time
export const isGuarded = (tick, source, defender) => isPerfect(tick, source, defender) || isBlocking(source, defender);

export function report(match, type, fighter, details) {
  const { x, y, z } = fighter.pos;
  match.events.push({ type, fighter: match.fighters.indexOf(fighter), pos: { x, y: y + BODY_HEIGHT / 2, z }, ...details });
}

export function stun(fighter, ticks) {
  enter(fighter, 'stunned');
  fighter.stun = ticks;
}

const stunParried = attacker => stun(attacker, PERFECT_STUN);

const canReply = (tick, defender, move) => Boolean(move.answerable) && Boolean(STATES[defender.state].flying)
  && defender.energy >= ENERGY_COSTS.reply && isFreshTap(tick, defender);

// there at once, out of any rock, facing the attacker and free to act
function reappear(match, attacker, defender, spot) {
  carry(defender, spot, match.arena);
  pushOffRocks(defender.pos, match.arena.rocks);
  Object.assign(defender.vel, { x: 0, y: 0, z: 0 });
  defender.yaw = Math.atan2(attacker.pos.x - defender.pos.x, attacker.pos.z - defender.pos.z);
  Object.assign(defender, { heading: defender.yaw, passing: false });
  rest(defender);
}

// REPLY ALL: out of the way of the blow and behind the one who gave chase, who is left stunned
function replyAll(match, attacker, defender) {
  const ahead = aheadOf(attacker.yaw);
  const behind = { x: attacker.pos.x - ahead.x * REPLY_GAP, y: attacker.pos.y, z: attacker.pos.z - ahead.z * REPLY_GAP };
  const from = { ...defender.pos };
  defender.energy -= ENERGY_COSTS.reply;
  reappear(match, attacker, defender, behind);
  stun(attacker, REPLY_STUN);
  report(match, 'replied', defender, { from });
}

// a perfect block's tap, with a side held and the energy for it
const canVanish = (tick, attacker, defender) => defender.tapSide !== 0 && defender.energy >= ENERGY_COSTS.vanish
  && isPerfect(tick, attacker, defender);

// VANISH: beside the attacker, on the side held as seen by the one who vanishes, and the attacker is open
function vanish(match, attacker, defender) {
  const aside = rightOf(Math.atan2(attacker.pos.x - defender.pos.x, attacker.pos.z - defender.pos.z));
  const reach = VANISH.gap * defender.tapSide;
  const beside = { x: attacker.pos.x + aside.x * reach, y: attacker.pos.y, z: attacker.pos.z + aside.z * reach };
  const from = { ...defender.pos };
  defender.energy -= ENERGY_COSTS.vanish;
  reappear(match, attacker, defender, beside);
  stun(attacker, VANISH.stun);
  report(match, 'vanished', defender, { from });
}

// level and away from where the blow came from
function findWayBack(source, defender) {
  const x = defender.pos.x - source.pos.x, z = defender.pos.z - source.pos.z;
  const flat = Math.hypot(x, z);
  return flat > 0 ? { x: x / flat, z: z / flat, flat } : { ...aheadOf(source.yaw), flat };
}

const tilt = ({ x, z }, pitch) => ({ x: x * Math.cos(pitch), y: Math.sin(pitch), z: z * Math.cos(pitch) });
const measurePitch = way => Math.asin(Math.min(1, Math.max(-1, way.y)));

// The ways below are unit vectors. The first is the line from where the blow came from to them
function findWay(source, defender) {
  const x = defender.pos.x - source.pos.x, y = defender.pos.y - source.pos.y, z = defender.pos.z - source.pos.z;
  const length = Math.hypot(x, y, z);
  return length > 0 ? { x: x / length, y: y / length, z: z / length } : { ...aheadOf(source.yaw), y: 0 };
}

// up or down as the two stand but never steeply, and off the ground if on it
function findLowWay(source, defender) {
  const away = findWayBack(source, defender);
  const slope = Math.atan2(defender.pos.y - source.pos.y, away.flat);
  const limited = Math.min(Math.max(slope, -STEEPEST_LAUNCH), STEEPEST_LAUNCH);
  return tilt(away, defender.pos.y > 0 ? limited : Math.max(limited, GROUND_LIFT));
}

// at a set angle whatever the two heights
const findSteepWay = pitch => (source, defender) => tilt(findWayBack(source, defender), pitch);

// the low way turned to the attacker's right (side 1) or left (side -1)
const findSideWay = side => (source, defender) => {
  const away = findWayBack(source, defender), right = rightOf(source.yaw);
  const keep = Math.cos(SMASH_SIDE_TURN), turn = Math.sin(SMASH_SIDE_TURN) * side;
  const x = away.x * keep + right.x * turn, z = away.z * keep + right.z * turn;
  const flat = Math.hypot(x, z);
  return tilt({ x: x / flat, z: z / flat }, measurePitch(findLowWay(source, defender)));
};

const AIMED = Object.freeze({
  up: findSteepWay(SMASH_UP_PITCH), down: findSteepWay(-SMASH_DOWN_PITCH), left: findSideWay(-1), right: findSideWay(1),
});

// the way a blow was aimed or falls, else the way it came. One who is held goes no steeper than a throw
function pickWay(source, defender, way) {
  if (AIMED[way]) return AIMED[way](source, defender);
  return defender.state === 'held' ? findLowWay(source, defender) : findWay(source, defender);
}

const isSlam = way => measurePitch(way) < -SLAM_PITCH;

// a body on the ground is lifted off it, unless it is slammed into it
const liftOff = (source, defender, way) => (defender.pos.y > 0 || isSlam(way) || measurePitch(way) >= GROUND_LIFT
  ? way : findLowWay(source, defender));

const sendAt = (defender, way, speed) => Object.assign(defender.vel, { x: way.x * speed, y: way.y * speed, z: way.z * speed });

export function push(source, defender, speed, way) {
  defender.struckWay = pickWay(source, defender, way);
  // one who is held is kept level with the holder
  sendAt(defender, defender.state === 'held' ? { ...findWayBack(source, defender), y: 0 } : defender.struckWay, speed);
}

// off their feet into `state`, along the way of the blow; a slam has them bounce
function fling(source, defender, state, speed, way) {
  defender.struckWay = pickWay(source, defender, way);
  sendAt(defender, liftOff(source, defender, defender.struckWay), speed);
  enter(defender, state);
  if (isSlam(defender.struckWay)) defender.bounce = SLAM_BOUNCE;
}

function gainEnergy(fighter, amount) {
  fighter.energy = Math.min(MAX_ENERGY, fighter.energy + amount);
}

function takeHealth({ attacker, defender, move }, damage) {
  const left = defender.health - damage;
  defender.health = left < NO_HEALTH ? 0 : left;
  if (!move.isAbility) gainEnergy(attacker, damage * ENERGY_PER_DAMAGE_DEALT);
  gainEnergy(defender, damage * ENERGY_PER_DAMAGE_TAKEN);
}

// what the blow costs in health, before any guard
const measureDamage = ({ attacker, move }) => move.damage * (move.isAbility ? 1 : attacker.boost?.damage ?? 1);

function block(match, blow) {
  const { defender, move, source } = blow;
  const chip = measureDamage(blow) * CHIP_SHARE;
  takeHealth(blow, Math.min(chip, Math.max(0, defender.health - 1)));    // chip never takes the last point
  defender.guard -= move.guardDamage;
  push(source, defender, move.push, pickAim(blow));
  enter(defender, 'block');
  defender.stun = move.blockstun;
  report(match, 'blocked', defender);
  if (defender.guard <= 0) breakGuard(match, defender);
}

function breakGuard(match, defender) {
  defender.guard = MAX_GUARD;
  enter(defender, 'dazed');
  Object.assign(defender, { stun: DAZE_TICKS, dazeWait: DAZE_AGAIN_TICKS });
  report(match, 'guardBroken', defender);
}

const pickLaunch = ({ launch }, power) => (Array.isArray(launch) ? launch[0] + (launch[1] - launch[0]) * power : launch);

// up, down, left or right, by the hand of the attacker or as the move always goes; else undefined
const pickAim = ({ way, move }) => way ?? move.way;

function launch(match, blow, isEnough) {
  const { defender, move, power, source } = blow;
  fling(source, defender, 'launched', pickLaunch(move, power), pickAim(blow));
  defender.isChaseable = Boolean(move.chaseable) && !isEnough;
  report(match, 'launched', defender);
}

function stagger(blow) {
  const { defender, move, source } = blow;
  push(source, defender, move.push, pickAim(blow));
  enter(defender, 'stunned');
  defender.stun = move.stun;
}

function knockOut(match, blow) {
  const { defender, source } = blow;
  fling(source, defender, 'ko', KO_SPEED, pickAim(blow));
  report(match, 'ko', defender);
}

// a daze that a move brought on lasts through hits, until as many as it allows have landed
function daze({ defender, move, source }) {
  push(source, defender, move.push);
  enter(defender, 'dazed');
  const dazeHits = move.dazeHits ?? Infinity, dazeKey = move.dazeKey ?? null;
  Object.assign(defender, { stun: move.daze, dazeHits, dazeKey, dazeWait: DAZE_AGAIN_TICKS });
}

function hitWhileDazed(match, { defender, move, source }) {
  defender.dazeHits--;
  if (defender.dazeHits > 0) {
    push(source, defender, move.push);
    return;
  }
  throwClear(match, source, defender);
}

// out of reach of what comes after
function throwClear(match, source, defender) {
  fling(source, defender, 'launched', DAZE_END_SPEED);
  defender.isChaseable = false;
  report(match, 'launched', defender);
}

// what a blow that got through does to one who is still standing
function affect(match, blow) {
  const { attacker, defender, move } = blow;
  const isEnough = isGangedUpon(defender) && measureComboRoom(attacker, defender) <= NO_HEALTH;
  if (move.launch) launch(match, blow, isEnough);
  else if (defender.state === 'held' && !move.releases) return;    // the one held stays held
  else if (isEnough) throwClear(match, blow.source, defender);
  else if (move.daze && defender.dazeWait === 0) daze(blow);
  else if (defender.dazeHits > 0) hitWhileDazed(match, blow);
  else stagger(blow);
}

// one who spins goes on through everything; one braced, through what neither throws nor dazes
const goesThrough = ({ ability }, move) => Boolean(ability?.spins || (ability?.braces && !move.launch && !move.daze));

// a graze stops nothing, so it counters nothing
const isCounter = (defender, move) => Boolean(STATES[defender.state].attacks) && !move.graze;

const isComboed = defender => Boolean(STATES[defender.state].helpless) && defender.juggle.hits > 0;

// what the combo under way on them has left to take, whoever has landed it and what still drains included
const measureComboRoom = ({ boost }, { juggle }) => COMBO_DAMAGE * (boost?.damage ?? 1) - juggle.damage - juggle.drain;

// Two who take turns could keep one from ever moving again: once their combo has done what one may, the
// next blow throws them clear
const isGangedUpon = ({ juggle }) => juggle.by.length > 1;

// no blow does more than the combo under way has room for. The blows of the body alone stay under it by
// their stuns; with moves in the mix they would not
function limitToCombo({ attacker, defender }, damage) {
  if (!isComboed(defender)) return damage;
  return Math.min(damage, Math.max(0, measureComboRoom(attacker, defender)));
}

// The burn a blow leaves, scaled to the room in the combo, which includes what the one it takes the
// place of was still to drain. Returns it with what it adds to the drain of the combo, or nothing
function fitBurn({ attacker, defender, move }) {
  const { burn } = defender;
  const replaced = burn ? Math.min(defender.juggle.drain, burn.left * burn.rate) : 0;
  const damage = Math.min(move.burn.damage, measureComboRoom(attacker, defender) + replaced);
  return damage > NO_HEALTH ? { burn: { ...move.burn, damage }, added: damage - replaced } : {};
}

function noteJuggle(match, { attacker, defender: { juggle } }, damage) {
  const by = match.fighters.indexOf(attacker);
  juggle.hits++;
  juggle.damage += damage;
  juggle.by = [...juggle.by.filter(each => each !== by), by];    // whoever struck last comes last
}

function wound(match, blow) {
  const { attacker, defender, move } = blow;
  const least = match.isTraining ? 1 : 0;    // nobody drops in training
  const taken = (defender.ability?.spins ? SPIN_DAMAGE_TAKEN : 1) * (defender.boost?.armor ?? 1);
  const damage = Math.min(limitToCombo(blow, measureDamage(blow)) * taken, defender.health - least);
  takeHealth(blow, damage);
  attacker.combo.hits++;
  attacker.combo.damage += damage;
  noteJuggle(match, blow, damage);
  // a move that only staggers is a strong opening, so no chase may stretch the combo it begins
  if (move.isAbility && !move.launch) attacker.chases = countMaxChases(attacker);
  report(match, 'hit', defender, { isCounter: isCounter(defender, move) });
  if (move.event) report(match, move.event, defender);
  if (defender.health <= 0) {
    knockOut(match, blow);
    return;
  }
  const { burn, added } = move.burn ? fitBurn(blow) : {};
  afflict(defender, { ...move, burn });
  if (burn && defender.burn) defender.juggle.drain += added;
  if (!move.graze && !goesThrough(defender, move)) affect(match, blow);
}

// PERSONAL SPACE on one it meets: no damage. A guard holds against it, as against a blow, and one who
// spins or is braced does not budge
export function shoveAway(match, attacker, defender) {
  if (isOut(defender) || defender.ability?.spins || defender.ability?.braces) return;
  if (isPerfect(match.tick, attacker, defender)) {
    report(match, 'perfect', defender);
    stunParried(attacker);
    return;
  }
  if (isBlocking(attacker, defender)) {
    push(attacker, defender, SHOVE.speed);
    enter(defender, 'block');
    defender.stun = SHOVE.blockstun;
    report(match, 'blocked', defender);
    return;
  }
  fling(attacker, defender, 'launched', SHOVE.speed);
  defender.isChaseable = false;
  report(match, 'launched', defender);
}

// Health drained out of one who stands in something, as in the flood: never the last point, no guard
// or armour keeps it off, and a combo takes no more of it than it has room for
export function soak(match, attacker, defender, damage) {
  if (defender.health <= 1) return;
  const taken = Math.min(limitToCombo({ attacker, defender }, damage), defender.health - 1);
  defender.health -= taken;
  defender.hurtTick = match.tick;
  if (isComboed(defender)) defender.juggle.drain += taken;
}

// falls down dead on the spot, with no blow and no attacker, as from too many pills
export function dropDead(match, fighter) {
  const ahead = aheadOf(fighter.yaw);
  fighter.health = 0;
  fighter.boost = null;
  enter(fighter, 'ko');
  Object.assign(fighter.vel, { x: -ahead.x * DEAD_STAGGER, y: 0, z: -ahead.z * DEAD_STAGGER });
  report(match, 'overdose', fighter);
  report(match, 'ko', fighter);
}

// a move's blow, from the body of its user unless it has a place of its own to come from (from:
// { pos, yaw }), as from a thing left behind: a perfect block only spoils that one. True, as it met
// them, blocked or not
export function strikeBody(match, attacker, defender, { from, ...move }) {
  const blow = { attacker, defender, move: { ...move, isAbility: true }, power: 0, source: from ?? attacker };
  if (strike(match, blow) && !from) stunParried(attacker);
  return true;
}

// The computer's fighter: reads the match and returns an input object, as a player does. It follows one
// plan of a few ticks at a time, answers what the other one does only after a moment, and draws every
// choice from its own seeded random, so that a match replays the same.

import { findRules } from '../abilities/rules.js';
import { chestOf, isInFront, measureFromSpine, measureReach } from './body.js';
import { canCast } from './casting.js';
import { countMaxChases } from './fighter.js';
import { IDLE_INPUT } from './input.js';
import { MOVES } from './moves.js';
import { createRandom } from './random.js';
import { STATES } from './states.js';
import { areFoes, foeOf, isOut, listFoes } from './teams.js';
import {
  BIG_CHARGE_TICKS, BODY_RADIUS, CHASE_TICKS, ENERGY_COSTS, HEAL_TICKS, MAX_ENERGY, MAX_HEALTH, OVERTIME_HOLD_TICKS, SHOT_TAP_TICKS,
  PERFECT_TICKS, SHOVE, SMASH_CHARGE_TICKS, SMASH_HOLD_TICKS, THROW,
} from './tuning.js';

// what makes it beatable: how late it answers, how often, and how long it dithers
const REACTION = 16;          // ticks a blow or a shot has to be coming before it is answered
const CHASE_REACTION = 8;     // and a launched opponent has to have been flying
const HESITATION = 45;        // at most this long between two plans, a third of it at close quarters
const GUARD_TICKS = 30;       // a raised guard stays up at least this long
const PARRY_EVERY = 26;       // and is tapped anew this often, in case a blow meets the tap
const BLOCK_SHARE = 0.6, WAKE_BLOCK_SHARE = 0.75, DODGE_SHARE = 0.35, SHOT_BLOCK_SHARE = 0.45, CHASE_SHARE = 0.7;
// against a move that comes at it, and one left lying in wait near it
const RUSH_BLOCK_SHARE = 0.45, RUSH_DODGE_SHARE = 0.3, TRAP_DODGE_SHARE = 0.6;
const GRIP_BLOCK_SHARE = 0.5;    // and against one about to take hold from afar
const CLIMB_SHARE = 0.6, CLIMB_TICKS = 90;    // and getting out of a flood of theirs
// against one who spins within reach
const SPIN_BLOCK_SHARE = 0.4, SPIN_DODGE_SHARE = 0.35;
// and against a thing that comes at it by itself
const BEAST_BLOCK_SHARE = 0.35, BEAST_DODGE_SHARE = 0.4;
// against a ball in play coming at it: how often it gets ready to meet it, and then to kick it back
const BALL_BLOCK_SHARE = 0.2, BALL_MEET_SHARE = 0.6, KICK_BACK_SHARE = 0.5;
const KICK_LEAD = 5, KICK_WITHIN = 1;    // it presses when the ball will be this near its body that many ticks on
// how often it shoves in place of a guard against a blow, replies to a chase blow, holds back its own, answers a charged
// shot with one, goes after one building overtime, and punishes a shove that met nobody
const SHOVE_SHARE = 0.6, REPLY_SHARE = 0.4, BAIT_SHARE = 0.3, MIRROR_SHARE = 0.6, INTERRUPT_SHARE = 0.6, PUNISH_SHARE = 0.6;
const OVERTIME_SHARE = 0.1;                   // of the bars that fill, how many it means to spend on overtime
// how often it aims a smash, ends a combo with the blast, vanishes from a smash and breaks out of a throw
const AIM_SHARE = 0.5, BLAST_SHARE = 0.03, VANISH_SHARE = 0.15, BREAK_SHARE = 0.35;
const BREAK_REACTION = 8;                     // ticks into the hold before it presses
const AIMS = Object.freeze([{ y: 1 }, { y: -1 }, { x: -1 }, { x: 1 }]);
const BAIT_TICKS = 16;                        // how long it holds its chase blow back
const MIRROR_REACTION = 8;                    // ticks a shot has to be charging before it answers
const MASH_FASTEST = 12, MASH_SLOWEST = 24;   // ticks between its presses in a clash
// how often it strikes first or covers up, when one who can fight comes within reach or recovers there
const ON_ARRIVAL = Object.freeze({ strike: 0.12, cover: 0.63 });
const ON_RECOVERY = Object.freeze({ strike: 0.05, cover: 0.3 });

const CLOSE = 1.5, FAR = 9;           // metres between the two bodies
const DASH_FROM = 6, ARRIVED = 0.8;
const INTERCEPT_REACH = 2.4;        // from further out than a blow lunges, so that the guard is up in time
const DANGER_REACH = 3, DANGER_SHOT = 16, DANGER_RUSH = 14;
const HEAL_BELOW = 80;
// how often it saves a bar that fills for its super; once that bar has sat full for SUPER_PATIENCE, how often
// at each choice it takes the super, or makes room for it; and after SAVE_LIMIT it gives up saving
const SAVE_SHARE = 0.6, SUPER_PATIENCE = 180, SUPER_SHARE = 0.6, SAVE_LIMIT = 480;
const ROOM = 8;            // metres between the bodies it takes a move to be at its best when thrown or run up
const ROOM_TICKS = 45;     // it gives up getting that far after this long
const ADAPT_TICKS = 60;    // with its controls swapped, this long before it has got the hang of it
const TAP_GAP = 6;                    // ticks between the presses of a string
const BLOW_TICKS = 13;                // at most this long from one blow of a string to the next
// how often a blow of a string is a kick, and how often the whole string is one that ends in a way of its own
const KICK_SHARE = 0.4, OPENING_KICK_SHARE = 0.1, FAVOURITE_SHARE = 0.2;
const FAVOURITES = Object.freeze(['PPPK', 'PKPK', 'KKKK', 'PPPP']);
const STUCK_STEP = 0.03, STUCK_TICKS = 30;
// With several on a side: how often it looks for a better one to go for, and what counts, in metres of distance:
// each of its own who has them already, staying with the one it has, being the one they go for, being down, and
// each point of health they have lost. And how often it lets those of its own who are nearer go first
const REVIEW_TICKS = 45, TAKEN = 9, STAYING = 4, MUTUAL = 3, LYING = 6, WEAKNESS = 0.04;
const WAIT_SHARE = 0.75;
const BLOWS = Object.freeze(['attack', 'smashCharge', 'smash', 'chase']);

// a plan: ask(into, sight) is the input that many ticks into it; isDone(sight, into) ends it early
const plan = (ticks, ask, isDone = () => false) => ({ ticks, ask, isDone });

const hold = (ticks, asked, isDone) => plan(ticks, () => asked, isDone);

// towards the opponent along the line to them, and over a rock that lies on it
export function headFor({ me, reach, isWalled }) {
  if (me.passing) return {};    // lets go of forward, so that it leads at them again
  return { z: 1, y: isWalled ? 1 : 0, dash: reach > DASH_FROM };
}

const approach = () => plan(90, (into, sight) => headFor(sight), sight => sight.reach <= ARRIVED);

const PRESSES = Object.freeze({ P: Object.freeze({ melee: true }), K: Object.freeze({ kick: true }) });

function drawString(random, length) {
  if (length === 4 && random() < FAVOURITE_SHARE) return FAVOURITES[Math.floor(random() * FAVOURITES.length)];
  return Array.from({ length }, (_, i) => (random() < (i === 0 ? OPENING_KICK_SHARE : KICK_SHARE) ? 'K' : 'P')).join('');
}

// a string of punches and kicks, each pressed as soon as the one before it is under way
const playString = length => ({ random }) => {
  const string = drawString(random, length);
  return plan(length * BLOW_TICKS + 10, (into, { me }) => {
    const thrown = me.attack?.string.length ?? 0;
    const isDue = into % TAP_GAP === 0 && (thrown > 0 || into < TAP_GAP * 2);
    return (isDue && PRESSES[string[thrown]]) || {};
  }, ({ me }, into) => into > TAP_GAP * 2 && Boolean(STATES[me.state].free));
};

// the aim is held only as it lets go, so that charging does not carry it off
function smash({ random }) {
  const held = SMASH_HOLD_TICKS + Math.floor(random() * SMASH_CHARGE_TICKS * 0.7);
  const aim = random() < AIM_SHARE ? AIMS[Math.floor(random() * AIMS.length)] : {};
  return plan(held + 24, into => ({ melee: into === 0, meleeHeld: into < held, ...(into >= held && into <= held + 1 && aim) }));
}

const pickSide = random => (random() < 0.5 ? -1 : 1);
const isOpen = ({ foe }) => foe.state === 'stunned' || foe.state === 'dazed';
const isGuardDone = (sight, into) => isOpen(sight) || (into >= GUARD_TICKS && !sight.threat);
const guard = () => plan(60, into => ({ block: true, blockTap: into % PARRY_EVERY === 0 }), isGuardDone);
// held up untimed: a run takes so long to arrive that taps would be perfect blocks far too often
const brace = () => hold(60, { block: true }, isGuardDone);
const circle = ({ random }) => hold(20 + Math.floor(random() * 30), { x: pickSide(random) });
const backOff = ({ random }) => hold(18, { x: pickSide(random), z: -1 });
const dodge = ({ random }) => hold(22, { x: pickSide(random), dash: true });
const slipAway = ({ random }) => hold(25, { x: pickSide(random), z: -1, dash: true });
const climbAway = () => hold(22, { y: 1, z: -1, dash: true });    // up and back from one who rushes
const gather = ({ random }) => hold(40 + Math.floor(random() * 60), { charge: true }, sight => sight.me.energy >= MAX_ENERGY);
const wait = () => hold(20, {});
const smallShot = () => plan(14, into => ({ shot: into === 0 }));
const bigShot = () => plan(SHOT_TAP_TICKS + BIG_CHARGE_TICKS + 30,
  into => ({ shot: into === 0, shotHeld: into < SHOT_TAP_TICKS + BIG_CHARGE_TICKS + 3 }));
const drink = () => plan(HEAL_TICKS + 2, into => ({ heal: into === 0 }));
// now and then the blow is held back, so that a reply tapped for it comes too soon
function chase({ random }) {
  const pressAt = random() < BAIT_SHARE ? BAIT_TICKS : 2;
  return plan(CHASE_TICKS, into => ({ z: 1, dashTap: into === 0, melee: into === pressAt }),
    sight => !STATES[sight.foe.state].flying);
}
// the block held, and melee pressed until the ring goes out
const throwThem = () => plan(14, into => ({ melee: into === 0, kick: into === 0 }));
const blast = () => ({ ...plan(2, into => ({ shot: into === 0 })), isBlast: true });
const SMASHING = Object.freeze(['smashCharge', 'smash']);
// the tap of a block that a smash is vanished from: close enough before it lands to count
const isDueToVanish = ({ foe }) => foe.state === 'smash' && foe.attack.tick === MOVES.smash.startup - PERFECT_TICKS + 1;
// guards without a tap, which would spoil the one to come, and taps with a side as the smash comes
const slip = ({ random }) => {
  const side = pickSide(random);
  return plan(SMASH_CHARGE_TICKS + MOVES.smash.startup, (into, sight) =>
    (isDueToVanish(sight) ? { block: true, blockTap: true, x: side } : { block: true }),
  sight => !SMASHING.includes(sight.foe.state));
};
const shove = () => plan(20, into => ({ block: true, melee: into % TAP_GAP === 0 }), sight => sight.me.state === 'shove');
const overtime = () => plan(OVERTIME_HOLD_TICKS + 30, () => ({ charge: true }), sight => sight.me.boost !== null);
// dashes in and punches
const pounce = () => plan(60, (into, sight) => (sight.reach > ARRIVED
  ? { ...headFor(sight), dash: true } : { melee: into % TAP_GAP === 0 }));
const climbOut = () => plan(CLIMB_TICKS, () => ({ y: 1, dash: true }), sight => !isFlooded(sight));
const unstick = ({ random }) => hold(30, { x: pickSide(random), y: 1, z: -1 });

const perform = slot => () => plan(2, into => ({ [slot]: into === 0 }));

const affords = name => ({ me }) => me.energy >= ENERGY_COSTS[name];
const canThrow = ({ foe, reach }) => reach <= THROW.reach && !STATES[foe.state].flying;
const canShoveNow = ({ me, reach }) => me.energy >= ENERGY_COSTS.shove && reach <= SHOVE.reach;
// the energy is there and the move's own rules find the moment right
const suits = slot => sight => canCast(sight.me, slot) && findRules(sight.me.abilities[slot], slot).suits(sight);
const SIGNATURE = perform('signature'), SUPER = perform('super');
// the energy is there, the moment is not right this close but would be from further off
const wantsRoom = slot => sight => canCast(sight.me, slot) && !suits(slot)(sight) && suits(slot)({ ...sight, reach: ROOM });
// backs off until the move suits, and casts it
const makeRoom = slot => () => plan(ROOM_TICKS,
  (into, sight) => (suits(slot)(sight) ? { [slot]: true } : { z: -1, dash: true }),
  sight => Boolean(STATES[sight.me.state].casts));
const ROOM_FOR_SIGNATURE = makeRoom('signature'), ROOM_FOR_SUPER = makeRoom('super');
// a signature that runs at them belongs to middle range too
const suitsRush = sight => Boolean(findRules(sight.me.abilities.signature, 'signature').rushes) && suits('signature')(sight);
const isLow = ({ me }) => me.energy < MAX_ENERGY / 2;
const SPENDING = Object.freeze([smallShot, bigShot, SIGNATURE, ROOM_FOR_SIGNATURE]);    // what takes from the bar

// a bar it has saved long enough: the super now, or room for it, or nothing
function claimSuper(mind, sight) {
  if (!mind.isSaving || mind.fullTicks < SUPER_PATIENCE) return null;
  const isNow = suits('super')(sight);
  if (!isNow && !wantsRoom('super')(sight)) return null;
  if (mind.random() >= SUPER_SHARE) return null;
  return isNow ? SUPER : ROOM_FOR_SUPER;
}

// a bar it means to spend on overtime, once there is time to stand and charge: far off, or with them down
function claimOvertime(mind, { me, foe, reach }) {
  const hasTime = reach > FAR || STATES[foe.state].untouchable;
  return mind.wantsOvertime && hasTime && me.energy >= MAX_ENERGY && !me.boost ? overtime() : null;
}

// no bar is kept for a super whose rules say so, nor in training, where it is always full
const isWorthSaving = ({ match, me }) => !match.isTraining && !findRules(me.abilities.super, 'super').unsaved;

// decided anew each time the bar fills
function noteBar(mind, sight) {
  const isFull = canCast(sight.me, 'super');
  if (isFull && mind.fullTicks === 0) {
    mind.wantsOvertime = isWorthSaving(sight) && mind.random() < OVERTIME_SHARE;    // not the bar of one not saved
    mind.isSaving = isWorthSaving(sight) && !mind.wantsOvertime && mind.random() < SAVE_SHARE;
  }
  if (!isFull || mind.fullTicks >= SAVE_LIMIT) mind.isSaving = false;
  mind.fullTicks = isFull ? mind.fullTicks + 1 : 0;
}

// what it may do, by how far apart the two are: [weight, plan, only when]
const CHOICES = Object.freeze({
  close: [
    [34, playString(4)], [14, playString(2)], [24, smash], [8, guard], [7, backOff], [5, circle],
    [8, SIGNATURE, suits('signature')], [8, ROOM_FOR_SIGNATURE, wantsRoom('signature')], [20, SUPER, suits('super')],
    [8, ROOM_FOR_SUPER, wantsRoom('super')], [6, throwThem, canThrow],
  ],
  guarded: [    // the opponent holds a block
    [60, smash], [20, playString(3)], [20, circle], [12, SIGNATURE, suits('signature')],
    [12, ROOM_FOR_SIGNATURE, wantsRoom('signature')], [25, SUPER, suits('super')], [12, ROOM_FOR_SUPER, wantsRoom('super')],
    [30, throwThem, canThrow],
  ],
  middle: [
    [60, approach], [22, smallShot, affords('smallShot')], [10, circle], [8, gather, isLow],
    [3, SIGNATURE, suits('signature')], [14, SUPER, suits('super')],    // seldom: they are mostly for range
    [3, SIGNATURE, suitsRush],    // so twice as often as one that throws
  ],
  far: [
    [40, approach], [24, gather, isLow], [18, smallShot, affords('smallShot')], [14, bigShot, affords('bigShot')], [4, circle],
    [30, SIGNATURE, suits('signature')], [60, SUPER, suits('super')],
  ],
  open: [[60, smash], [40, playString(4)], [30, SUPER, suits('super')], [10, throwThem, canThrow]],    // the opponent is stunned or dazed
  crowded: [    // one of its own is at them already
    [30, circle], [15, backOff], [25, smallShot, affords('smallShot')], [12, bigShot, affords('bigShot')], [20, gather, isLow],
    [20, SIGNATURE, suits('signature')], [20, SUPER, suits('super')],
  ],
  untouchable: [    // the opponent is down
    [40, approach], [30, gather, isLow], [30, wait], [30, SIGNATURE, suits('signature')], [60, SUPER, suits('super')],
  ],
});

// how many of its own have the same one as it, those who pass `test`
const countSharing = ({ match, me, foe }, test) => match.fighters
  .filter(mate => mate !== me && !areFoes(mate, me) && !isOut(mate) && foeOf(match, mate) === foe && test(mate)).length;

const isCrowded = sight => sight.reach > CLOSE && countSharing(sight, mate => measureReach(mate, sight.foe) < sight.reach) > 0;

function nameSituation(sight) {
  const { foe, reach } = sight;
  if (STATES[foe.state].untouchable) return 'untouchable';
  if (reach > FAR) return 'far';
  if (reach > CLOSE) return 'middle';
  if (isOpen(sight)) return 'open';
  return foe.state === 'block' ? 'guarded' : 'close';
}

const wantsDrink = ({ me, foe, reach }) =>
  !me.healUsed && me.health < HEAL_BELOW && (reach > FAR || STATES[foe.state].untouchable);

// with a time to win in, it does not stand off
const isPressed = ({ me, foe, reach }) => me.doom > 0 && reach > CLOSE && !STATES[foe.state].untouchable;
// nor does it hold back
const PASSIVE = Object.freeze([guard, backOff, circle, wait]);
const isHeldBack = (make, { me }) => me.doom > 0 && PASSIVE.includes(make);

function choosePlan(mind, sight) {
  if (isPressed(sight)) return approach();
  if (wantsDrink(sight)) return drink();
  const spend = claimOvertime(mind, sight);
  if (spend) return spend;
  const claim = claimSuper(mind, sight);
  if (claim) return claim();
  const situation = isCrowded(sight) && mind.random() < WAIT_SHARE ? 'crowded' : nameSituation(sight);
  const open = CHOICES[situation]
    .filter(([, make, isOpen]) => (!isOpen || isOpen(sight)) && !isHeldBack(make, sight) && !(mind.isSaving && SPENDING.includes(make)));
  let roll = mind.random() * open.reduce((sum, [weight]) => sum + weight, 0);
  const [, make] = open.find(([weight]) => (roll -= weight) < 0) ?? open.at(-1);
  return make(mind);
}

const rise = (from, to) => ({ x: to.x - from.x, y: to.y - from.y, z: to.z - from.z });
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;

// homing in on it, or live and coming nearer, as a ball in play does
const isOnItsWay = ({ isHoming, target, isLive, pos, vel }, index, chest) =>
  (isHoming && target === index) || Boolean(isLive) && dot(vel, rise(pos, chest)) > 0;

// a shot of the opponent's on its way here, if any
function findComingShot({ match, me, foe }) {
  const owner = match.fighters.indexOf(foe), index = match.fighters.indexOf(me), chest = chestOf(me);
  return match.shots.find(shot => shot.owner === owner && isOnItsWay(shot, index, chest)
    && Math.hypot(shot.pos.x - chest.x, shot.pos.y - chest.y, shot.pos.z - chest.z) < DANGER_SHOT);
}

// whether a blow pressed now would meet the ball
function isAtHand(sight) {
  const ball = findComingShot(sight);
  if (!ball) return false;
  const { pos, vel } = ball;
  const soon = { x: pos.x + vel.x * KICK_LEAD, y: pos.y + vel.y * KICK_LEAD, z: pos.z + vel.z * KICK_LEAD };
  return measureFromSpine(sight.me, soon).gap - BODY_RADIUS < KICK_WITHIN;
}

const isRushComing = ({ match, me, foe, reach }) =>
  Boolean(STATES[foe.state].casts && foe.ability.isComing) && foeOf(match, foe) === me && reach <= DANGER_RUSH;

const isGripComing = ({ match, me, foe }) => Boolean(STATES[foe.state].casts && foe.ability.isGripping) && foeOf(match, foe) === me;

const isSpinNear = ({ foe, reach }) => Boolean(STATES[foe.state].casts && foe.ability.spins) && reach <= DANGER_REACH;

const isTheirs = ({ match, me }, { owner }) => areFoes(match.fighters[owner], me);

// whether a thing the other side has left is too near by its own rules; charges: one that comes at it
export function isMenaced(sight, charges) {
  const { match, me } = sight;
  return match.things.some(thing => {
    const rules = findRules(thing.key, thing.slot);
    return isTheirs(sight, thing) && Boolean(rules.charges) === charges && Boolean(rules.menaces?.(thing, me));
  });
}

// whether a flood of the other side's has it under, by the flood's own rules
function isFlooded(sight) {
  const { match, me } = sight;
  return match.things.some(thing => isTheirs(sight, thing) && Boolean(findRules(thing.key, thing.slot).floods?.(thing, me)));
}

// 'blow', 'spin', 'rush', 'grip', 'beast', 'shot', 'ball' or null
export function findThreat(sight) {
  const { me, foe, reach } = sight;
  if (BLOWS.includes(foe.state) && reach <= DANGER_REACH && isInFront(foe, me)) return 'blow';
  if (isSpinNear(sight)) return 'spin';
  if (isRushComing(sight)) return 'rush';
  if (isGripComing(sight)) return 'grip';
  if (isMenaced(sight, true)) return 'beast';
  const shot = findComingShot(sight);
  if (!shot) return null;
  return shot.isLive ? 'ball' : 'shot';
}

// waits for the ball and punches it back as it arrives
const kickBack = () => plan(45, (into, sight) => ({ melee: isAtHand(sight) }), sight => sight.threat !== 'ball');
const meetBall = mind => (mind.random() < KICK_BACK_SHARE ? kickBack() : dodge(mind));

// a blow from within the ring is now and then met with a shove instead of the guard, though not with a bar
// saved for a super, nor by one whose signature is a power-up: theirs goes on that
function meetBlow(mind, sight) {
  const isSpare = !mind.isSaving && !findRules(sight.me.abilities.signature, 'signature').boost;
  return isSpare && canShoveNow(sight) && mind.random() < SHOVE_SHARE ? shove() : guard();
}

// how often it blocks each kind of threat, and how often and how it gets out of the way
const ANSWERS = Object.freeze({
  blow: { block: BLOCK_SHARE, cover: meetBlow, evades: 0, evade: dodge },
  spin: { block: SPIN_BLOCK_SHARE, cover: guard, evades: SPIN_DODGE_SHARE, evade: slipAway },
  beast: { block: BEAST_BLOCK_SHARE, cover: brace, evades: BEAST_DODGE_SHARE, evade: dodge },
  rush: { block: RUSH_BLOCK_SHARE, cover: brace, evades: RUSH_DODGE_SHARE, evade: climbAway },
  grip: { block: GRIP_BLOCK_SHARE, cover: brace, evades: 0, evade: dodge },
  shot: { block: SHOT_BLOCK_SHARE, cover: guard, evades: DODGE_SHARE, evade: dodge },
  ball: { block: BALL_BLOCK_SHARE, cover: guard, evades: BALL_MEET_SHARE, evade: meetBall },
});

// block, dodge or nothing: decided once for each threat, a moment after it began
function answerThreat(mind, sight) {
  mind.threatTicks = sight.threat ? mind.threatTicks + 1 : 0;
  if (mind.threatTicks !== REACTION || mind.isSlipping) return null;    // it has its answer to a smash
  const { block, cover, evades, evade } = ANSWERS[sight.threat];
  const roll = mind.random();
  if (roll < evades) return evade(mind);
  return roll < evades + block ? cover(mind, sight) : null;
}

function answerTrap(mind, sight) {
  mind.trapTicks = isMenaced(sight, false) ? mind.trapTicks + 1 : 0;
  return mind.trapTicks === REACTION && mind.random() < TRAP_DODGE_SHARE ? dodge(mind) : null;
}

function answerFlood(mind, sight) {
  mind.floodTicks = isFlooded(sight) ? mind.floodTicks + 1 : 0;
  return mind.floodTicks === REACTION && mind.random() < CLIMB_SHARE ? climbOut() : null;
}

// goes after a body that can be chased, most of the time
function answerLaunch(mind, sight) {
  const { me, foe } = sight;
  const isLeft = countSharing(sight, ({ state }) => state === 'chase') === 0;    // to it, not to one of its own
  const isChaseable = STATES[foe.state].flying && foe.isChaseable && me.chases < countMaxChases(me) && isLeft;
  mind.launchTicks = isChaseable ? mind.launchTicks + 1 : 0;
  return mind.launchTicks === CHASE_REACTION && mind.random() < CHASE_SHARE ? chase(mind) : null;
}

// a shot charged from far off is now and then answered with one, and the two meet
function answerCharge(mind, { me, foe, reach }) {
  const canSpend = !mind.isSaving && me.energy >= ENERGY_COSTS.bigShot;
  const isCharging = foe.state === 'shotCharge' && reach > DASH_FROM && STATES[me.state].free && canSpend;
  mind.chargeTicks = isCharging ? mind.chargeTicks + 1 : 0;
  return mind.chargeTicks === MIRROR_REACTION && mind.random() < MIRROR_SHARE ? bigShot() : null;
}

// one who stands charging a full bar is about to go into overtime
function answerBuild(mind, { foe }) {
  const isBuilding = foe.state === 'charge' && foe.brimTicks > 0;
  mind.buildTicks = isBuilding ? mind.buildTicks + 1 : 0;
  return mind.buildTicks === CHASE_REACTION && mind.random() < INTERRUPT_SHARE ? pounce() : null;
}

// a combo of its own that has landed is now and then ended with the blast: decided once for each
function answerCombo(mind, { me, foe, reach }) {
  const hasLanded = me.state === 'attack' && me.attack.hasHit && me.combo.hits > 0 && !me.hasBlasted;
  const isHad = me.energy >= ENERGY_COSTS.blast && !mind.isSaving && reach <= MOVES.blast.lunge && STATES[foe.state].helpless;
  const isNew = hasLanded && isHad && !mind.isComboSeen;
  mind.isComboSeen = me.combo.hits > 0 && (mind.isComboSeen || hasLanded);
  return isNew && mind.random() < BLAST_SHARE ? blast() : null;
}

// a smash being charged within reach is now and then vanished from instead: decided once for each
function answerSmash(mind, { me, foe, reach }) {
  const isCharging = foe.state === 'smashCharge' && reach <= DANGER_REACH;
  const isHad = STATES[me.state].canParry && me.energy >= ENERGY_COSTS.vanish && !mind.isSaving;
  const isNew = isCharging && !mind.isSmashSeen;
  mind.isSmashSeen = SMASHING.includes(foe.state) && (mind.isSmashSeen || isCharging);
  mind.isSlipping &&= mind.isSmashSeen;
  if (!isNew || !isHad || mind.random() >= VANISH_SHARE) return null;
  mind.isSlipping = true;
  return slip(mind);
}

// a shove or a throw that met nobody leaves them open for its recovery
function isWhiffing({ state, attack }) {
  if (state === 'shove') return attack.tick >= SHOVE.startup + SHOVE.active;
  return state === 'throw' && !attack.hasHit && !attack.isHolding && attack.tick >= THROW.startup + THROW.active;
}

function answerWhiff(mind, { foe, reach }) {
  const isRecovering = isWhiffing(foe);
  const isNew = isRecovering && !mind.isFoeRecovering;
  mind.isFoeRecovering = isRecovering;
  return isNew && reach <= DASH_FROM && mind.random() < PUNISH_SHARE ? pounce() : null;
}

// asked to move for a while and not getting anywhere, as against a rock
function answerStuck(mind, { me, reach }) {
  const moved = Math.hypot(me.pos.x - mind.was.x, me.pos.y - mind.was.y, me.pos.z - mind.was.z);
  const isStuck = mind.isMoving && STATES[me.state].free && reach > ARRIVED && moved < STUCK_STEP;
  mind.was = { ...me.pos };
  mind.stuckTicks = isStuck ? mind.stuckTicks + 1 : 0;
  if (mind.stuckTicks < STUCK_TICKS) return null;
  mind.stuckTicks = 0;
  return unstick(mind);
}

function follow(mind, next) {
  Object.assign(mind, { plan: next, into: 0 });
}

const isSpent = ({ plan: current, into }, sight) => into >= current.ticks || current.isDone(sight, into);

// the plan in hand, or a new one after a moment's dither
function carryOn(mind, sight) {
  if (mind.plan && isSpent(mind, sight)) {
    const longest = sight.reach > CLOSE ? HESITATION : HESITATION / 3;
    mind.pause = isOpen(sight) || sight.me.doom > 0 ? 0 : Math.floor(mind.random() * longest);
    mind.plan = null;
  }
  if (mind.plan) return;
  if (mind.pause > 0) mind.pause--;
  else follow(mind, choosePlan(mind, sight));
}

// an answer to what just happened takes the place of the plan
function decide(mind, sight) {
  const answers = [
    answerRecovery(mind, sight), answerLaunch(mind, sight), answerCombo(mind, sight), answerSmash(mind, sight),
    answerThreat(mind, sight), answerTrap(mind, sight),
    answerFlood(mind, sight), answerCharge(mind, sight), answerBuild(mind, sight), answerWhiff(mind, sight),
    answerArrival(mind, sight), answerStuck(mind, sight),
  ];
  const answer = answers.find(Boolean);
  if (answer) follow(mind, answer);
  else carryOn(mind, sight);
}

// whether the straight line from chest to chest passes through a rock that still stands
function isRockBetween(me, foe, rocks) {
  const from = chestOf(me), line = rise(from, chestOf(foe));
  const length = dot(line, line);
  return rocks.some(rock => {
    if (rock.health <= 0 || length === 0) return false;
    const share = Math.min(1, Math.max(0, dot(rise(from, rock.pos), line) / length));
    const nearest = { x: from.x + line.x * share, y: from.y + line.y * share, z: from.z + line.z * share };
    return Math.hypot(nearest.x - rock.pos.x, nearest.y - rock.pos.y, nearest.z - rock.pos.z) < rock.radius + BODY_RADIUS;
  });
}

export function look(match, index) {
  const me = match.fighters[index], foe = foeOf(match, me);
  const sight = { match, me, foe, reach: measureReach(me, foe), isWalled: isRockBetween(me, foe, match.arena.rocks) };
  return { ...sight, ...findThreats(match, me, foe, sight) };
}

// the threat there is, the one it is locked on to first, and who else it comes from: { threat, aside }
function findThreats(match, me, foe, sight) {
  const threat = findThreat(sight);
  if (threat) return { threat, aside: null };
  const others = listFoes(match, me).filter(other => other !== foe && !isOut(other));
  const threats = others.map(other => findThreat({ match, me, foe: other, reach: measureReach(me, other) }));
  const at = threats.findIndex(Boolean);
  return at < 0 ? { threat: null, aside: null } : { threat: threats[at], aside: others[at] };
}

// how good one is to go for, the less the better
function rate({ match, me }, foe) {
  const index = match.fighters.indexOf(foe);
  const taken = match.fighters.filter(mate => mate !== me && !areFoes(mate, me) && !isOut(mate) && mate.target === index).length;
  return measureReach(me, foe) + taken * TAKEN - (me.target === index ? STAYING : 0) - (foeOf(match, foe) === me ? MUTUAL : 0)
    + (STATES[foe.state].untouchable ? LYING : 0) - (MAX_HEALTH - foe.health) * WEAKNESS;
}

function pickPrey(sight, standing) {
  const rates = standing.map(foe => rate(sight, foe));
  return standing[rates.indexOf(Math.min(...rates))];
}

// Whether to press on to the next one: when somebody else comes at it, and now and then to one better to go for,
// but not in the middle of anything
function wantsNext(mind, sight) {
  const { match, me } = sight;
  const standing = listFoes(match, me).filter(foe => !isOut(foe));
  if (standing.length < 2) return false;
  if (match.tick % REVIEW_TICKS === 0 || !standing.includes(mind.prey)) mind.prey = pickPrey(sight, standing);
  if (sight.aside) mind.prey = sight.aside;
  const isIdle = Boolean(STATES[me.state].free || STATES[me.state].blocks) && me.combo.hits === 0;
  return isIdle && match.fighters[me.target] !== mind.prey;
}

// a guard only stops what comes from the front: from one at its back it gets away instead
const takeCover = (mind, { me, foe }) => (isInFront(me, foe) ? guard() : slipAway(mind));

// back on their feet next to the opponent: it covers up, or strikes at once
function answerRecovery(mind, sight) {
  const covered = mind.covers;
  mind.covers = null;    // decided anew the next time
  if (covered === null || sight.reach > DANGER_REACH) return null;
  return covered ? takeCover(mind, sight) : playString(4)(mind);
}

// the odds to go by on the tick one comes within reach or gets control back there, else null
function noteApproach(mind, sight) {
  const { foe, reach } = sight;
  const { isAway: wasAway, isFoeHelpless: wasHelpless } = mind;
  mind.isAway = reach > INTERCEPT_REACH;
  mind.isFoeHelpless = Boolean(STATES[foe.state].helpless);
  // one who rushes in has been answered already, as a threat
  if (mind.isAway || mind.isFoeHelpless || isRushComing(sight)) return null;
  if (wasAway) return ON_ARRIVAL;
  return wasHelpless ? ON_RECOVERY : null;
}

// strikes first, covers up or carries on, as the dice say
function answerArrival(mind, sight) {
  const odds = noteApproach(mind, sight);
  if (!odds || !STATES[sight.me.state].free) return null;
  const roll = mind.random();
  if (roll < odds.strike) return playString(4)(mind);
  return roll < odds.strike + odds.cover ? takeCover(mind, sight) : null;
}

function drop(mind) {
  Object.assign(mind, { plan: null, pause: 0, threatTicks: 0, trapTicks: 0, floodTicks: 0, stuckTicks: 0, isMoving: false });
  return IDLE_INPUT;
}

// While hit or thrown there is nothing to plan. It often holds block meanwhile, so that the guard is
// up on the first free tick, before a blow timed for it lands.
function endure(mind, sight) {
  mind.covers ??= mind.random() < WAKE_BLOCK_SHARE;
  const input = drop(mind);
  if (isBreakNow(mind, sight)) return { ...input, melee: true, kick: true };
  if (isReplyNow(mind, sight)) return { ...input, block: true, blockTap: true };
  return mind.covers && sight.reach <= DANGER_REACH ? { ...input, block: true } : input;
}

// whether to press out of a throw now: decided once for each hold, as it begins
function isBreakNow(mind, { me, foe }) {
  const isThrown = me.state === 'held' && Boolean(foe.attack?.isHolding);
  mind.heldTicks = isThrown ? mind.heldTicks + 1 : 0;
  if (mind.heldTicks === 1) mind.willBreak = mind.random() < BREAK_SHARE;
  return mind.heldTicks === BREAK_REACTION && mind.willBreak;
}

// whether to tap the block for a chase blow that is coming: decided once for each, as it begins
function isReplyNow(mind, { me, foe }) {
  const isComing = Boolean(STATES[me.state].flying) && foe.attack?.name === 'chaseHit' && !foe.attack.hasHit
    && me.energy >= ENERGY_COSTS.reply;
  const isNew = isComing && !mind.isBlowSeen;
  mind.isBlowSeen = isComing;
  return isNew && mind.random() < REPLY_SHARE;
}

// presses at a pace picked for this clash
function mash(mind, { ticks }) {
  mind.mashEvery ??= MASH_FASTEST + Math.floor(mind.random() * (MASH_SLOWEST - MASH_FASTEST + 1));
  return { ...drop(mind), melee: ticks % mind.mashEvery === 0 };
}

// a move of its own that can be steered, as a spin, is taken to the opponent
const isSteering = ({ me }) => Boolean(STATES[me.state].casts && me.ability.control);

// a shot asked for in the middle of a blow would set off the blast, which it only means to with that plan
const isStray = (mind, { me }) => !mind.plan.isBlast && (me.state === 'attack' || me.state === 'smash');

// what it asks for in order to get what it wants, once it is used to the swapped controls
function compensate(mind, input) {
  if (mind.reversedTicks <= ADAPT_TICKS) return input;
  return { ...input, x: 0 - input.x, z: 0 - input.z };
}

// a move of its own that bends to the side held as it strikes
const isCurving = ({ me }) => Boolean(STATES[me.state].casts && findRules(me.ability.key, me.ability.slot).curves);

// it picks a side, or none, and holds it
function holdCurve(mind) {
  mind.curve ??= Math.floor(mind.random() * 3) - 1;
  return { ...IDLE_INPUT, x: mind.curve };
}

function think(mind, sight) {
  const { match } = sight;
  mind.reversedTicks = sight.me.reversed > 0 ? mind.reversedTicks + 1 : 0;
  noteBar(mind, sight);
  if (sight.me.state === 'clash') return mash(mind, match.clash);
  mind.mashEvery = null;
  if (STATES[sight.me.state].helpless) return endure(mind, sight);
  if (isCurving(sight)) return holdCurve(mind);
  mind.curve = null;
  if (isSteering(sight)) return compensate(mind, { ...IDLE_INPUT, ...headFor(sight) });
  decide(mind, sight);
  if (!mind.plan) return drop(mind);
  const input = { ...IDLE_INPUT, ...mind.plan.ask(mind.into, sight) };
  if (isStray(mind, sight)) input.shot = false;
  mind.into++;
  mind.isMoving = Boolean(input.x || input.y || input.z);
  return compensate(mind, input);
}

// read(match, index): what it asks for the fighter at that index. One for each match.
export function createCpu(seed) {
  const mind = {
    prey: null,    // the one of several it wants to go for
    random: createRandom(seed), plan: null, into: 0, pause: 0,
    threatTicks: 0, trapTicks: 0, floodTicks: 0, launchTicks: 0, reversedTicks: 0, fullTicks: 0, isSaving: false, wantsOvertime: false, curve: null, covers: null, isAway: true, isFoeHelpless: false, stuckTicks: 0, isMoving: false, was: { x: 0, y: 0, z: 0 },
    chargeTicks: 0, buildTicks: 0, isFoeRecovering: false, isBlowSeen: false, mashEvery: null,
    isComboSeen: false, isSmashSeen: false, isSlipping: false, heldTicks: 0, willBreak: false,
  };
  return (match, index) => {
    const sight = look(match, index);
    if (isOut(sight.me)) return IDLE_INPUT;
    const input = think(mind, sight);
    return wantsNext(mind, sight) ? { ...input, nextTarget: true } : input;
  };
}

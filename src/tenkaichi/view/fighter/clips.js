// Which clip of anims.glb a body plays for what the sim says it is doing, or for the part it has
// outside the fight (see restAfterResult.js). fade: seconds the clip
// takes to come in. once: it plays one time, holds its last pose and starts again with every new
// action; any other loops. at: its time follows the sim instead of running by itself. rate: how fast
// it runs. While a signature or super lasts, its look says which of ABILITY_CUES it is.

import { findDazedLook, findLook } from '../../abilities/looks.js';
import { MOVES, SHOTS } from '../../sim/moves.js';
import { localizeVelocity } from '../../sim/movement.js';
import { GET_UP_TICKS, HEAL_TICKS, SHOVE, THROW, perTick } from '../../sim/tuning.js';

const SMOOTH = 0.15, SETTLE = 0.1;
const SNAPPY = 2 / 60;    // blows and hits have to show at once
const RUN_CONE = 0.6;             // share of the speed that has to go one way to run or back off rather than strafe

const loop = (clip, changes) => Object.freeze({ clip, fade: SMOOTH, ...changes });
const once = (clip, changes) => loop(clip, { once: true, fade: SNAPPY, ...changes });
const lerp = (from, to, share) => from + (to - from) * share;

// out: the stretch of a blow's clip, in seconds, in which the fist, the foot or the shot is out
const KICKING = Object.freeze({ clip: 'kick', out: [0.24, 0.36] });
const BLOWS = Object.freeze({
  jab: { clip: 'jab', out: [0.2, 0.33] },
  cross: { clip: 'cross', out: [0.27, 0.46] },
  hook: { clip: 'hook', out: [0.2, 0.3] },
  lowKick: { clip: 'lowKick', out: [0.2, 0.32] },
  midKick: { clip: 'midKick', out: [0.22, 0.34] },
  highKick: { clip: 'highKick', out: [0.25, 0.37] },
  risingKick: { clip: 'risingKick', out: [0.26, 0.38] },
  spinKick: { clip: 'spinKick', out: [0.28, 0.42] },
  axeKick: { clip: 'axeKick', out: [0.28, 0.4] },
  roundhouse: KICKING,
  straight: { clip: 'smash', out: [0.14, 0.24] },
  haymaker: { clip: 'smash', out: [0.14, 0.24] },
  smash: { clip: 'smash', out: [0.14, 0.24] },
  chaseHit: { clip: 'smash', out: [0.14, 0.24] },
  blast: { clip: 'shoot', out: [0.3, 0.42] },
  smallShot: { clip: 'shoot', out: [0.3, 0.42] },
  bigShot: { clip: 'shoot', out: [0.3, 0.42] },
});
// a smash aimed upwards or aside is drawn as the blow that goes that way; downwards it is the smash itself
const AIMED_BLOWS = Object.freeze({ up: KICKING, left: BLOWS.hook, right: BLOWS.hook });
const SHOT_DRAWN = 0.15;    // seconds into the shoot clip with the hands drawn back

// the limb is out exactly while the blow can land, or the shot leaves, so the sim's timing shows
const followBlow = ([from, to]) => ({ attack: { name, tick } }, duration) => {
  const { startup, active = 0, recovery } = MOVES[name] ?? SHOTS[name];
  if (tick < startup) return lerp(0, from, tick / startup);
  if (tick < startup + active) return lerp(from, to, (tick - startup) / active);
  return lerp(to, duration, Math.min(1, (tick - startup - active) / recovery));
};

const spread = ticks => ({ stateTicks }, duration) => duration * Math.min(1, stateTicks / ticks);

const SHOVING = once('flex', { at: spread(SHOVE.startup + SHOVE.active) });
const PUSHING = once('shoot', { at: () => 0.36 });    // the hands out, as a shot leaves

const cueClip = ({ clip, out }) => once(clip, { at: followBlow(out) });
const nameCues = blows => Object.freeze(Object.fromEntries(Object.entries(blows).map(([name, blow]) => [name, cueClip(blow)])));
const BLOW_CUES = nameCues(BLOWS), AIMED_CUES = nameCues(AIMED_BLOWS);
const FRONT_CUES = Object.freeze([once('hitHead'), once('hitGut')]);
// by the way the blow sends them, against the way they face
const KNOCKED_CUES = Object.freeze({
  ahead: once('hitBack'), left: once('hitLeft'), right: once('hitRight'), down: once('hitDown'), up: once('hitUp'),
});
const STEEP = 0.6;    // the share of a way that has to go up or down for the body to be crushed or lifted
const AIMING = once('shoot', { at: () => SHOT_DRAWN });
const GLIDING = loop('hover');

// pace: the ground speed at which the planted feet of the clip stay on their spot at rate 1
const step = (clip, pace) => Object.freeze({ cue: loop(clip), pace });
const STEPS = Object.freeze({
  forward: step('run', perTick(6)),
  back: step('backpedal', perTick(4.5)),
  left: step('strafeLeft', perTick(4.2)),
  right: step('strafeRight', perTick(4.2)),
});

const cueBlow = ({ attack }) => AIMED_CUES[attack.way] ?? BLOW_CUES[attack.name];

const REACHING = once('grab', { at: spread(THROW.startup + THROW.active) });
// the heave runs through the hold and the follow through
const HEAVING = once('throwOver', {
  at: ({ attack }, duration) => duration * Math.min(1, (attack.tick - attack.grabbedAt) / (THROW.holdTicks + THROW.follow)),
});
// reaching for them, a miss held out as long as it takes to recover, or the throw itself
const cueThrow = ({ attack }) => (attack?.grabbedAt === undefined ? REACHING : HEAVING);

// 'up', 'down', 'ahead', 'left', 'right', or 'back' for a blow from the front
function nameKnock({ struckWay, yaw }) {
  if (!struckWay) return 'back';
  if (Math.abs(struckWay.y) > STEEP) return struckWay.y > 0 ? 'up' : 'down';
  const { ahead, right } = localizeVelocity({ vel: struckWay, heading: yaw });
  if (Math.abs(right) > Math.abs(ahead)) return right > 0 ? 'right' : 'left';
  return ahead > 0 ? 'ahead' : 'back';
}

// the body bends away from the blow; hits from the front in a row take turns between two reactions
const cueHit = fighter => KNOCKED_CUES[nameKnock(fighter)] ?? FRONT_CUES[fighter.action % FRONT_CUES.length];

function pickStep(ahead, right, speed) {
  if (ahead > speed * RUN_CONE) return STEPS.forward;
  if (-ahead > speed * RUN_CONE) return STEPS.back;
  return right > 0 ? STEPS.right : STEPS.left;
}

// the body faces the opponent, so which steps it takes depends on the way it moves against that
function cueGroundMove(fighter) {
  const { ahead, right } = localizeVelocity({ vel: fighter.vel, heading: fighter.yaw });
  const speed = Math.hypot(ahead, right);
  const { cue, pace } = pickStep(ahead, right, speed);
  return { ...cue, rate: speed / pace };
}

// what the looks of the signatures and supers may ask a body to do
export const ABILITY_CUES = Object.freeze({
  throwOver: once('throwOver'), throwForward: once('throwForward'), cast: once('cast'), flex: once('flex'),
  drink: once('drink', { fade: SMOOTH }), strum: loop('strum'), grab: once('grab'), held: loop('held'),
  slide: loop('slide'), ride: loop('ride'),
  idle: loop('idle'), hover: GLIDING, fly: loop('fly'), run: loop('run', { rate: 2 }),
  charge: loop('charge'), kick: once('kick'), victory: once('victory', { fade: SMOOTH }),
  hitGut: once('hitGut'),
});

const spanning = (from, to) => ({ stateTicks }, duration) =>
  duration * Math.min(1, Math.max(0, (stateTicks - from) / (to - from)));

const holding = share => (fighter, duration) => duration * share;

const DAZED = loop('dazed', { fade: SNAPPY });

// swaying, unless the move that dazed them says how they stand
function cueDaze(fighter) {
  const pose = findDazedLook(fighter);
  return pose ? { ...ABILITY_CUES[pose.clip], at: holding(pose.share) } : DAZED;
}

function cueAbility(fighter) {
  const { clip, from, to, share } = findLook(fighter.ability.key).pose(fighter);
  if (share !== undefined) return { ...ABILITY_CUES[clip], at: holding(share) };
  return to ? { ...ABILITY_CUES[clip], at: spanning(from, to) } : ABILITY_CUES[clip];
}

const LEVEL = Object.freeze({ yaw: 0, pitch: 0 });
const ON_FOOT = Object.freeze({ lift: 0, isLegless: false });

// the light a power-up has the body give off, or null
export const findTint = ({ boost }) => (boost && findLook(boost.key).tint) || null;

// the spinning kick goes once round, over its startup, so that the heel comes in facing them
function findSpin({ attack: { name, tick } }) {
  if (name !== 'spinKick') return LEVEL;
  return { yaw: -2 * Math.PI * Math.min(1, tick / MOVES.spinKick.startup), pitch: 0 };
}

// how a blow or a move turns and tips the drawn body on top of its own way
export function findTurn(fighter, still = false) {
  if (fighter.state === 'attack') return still ? LEVEL : findSpin(fighter);
  if (fighter.state !== 'signature' && fighter.state !== 'super') return LEVEL;
  return findLook(fighter.ability.key).turn?.(fighter, still) ?? LEVEL;
}

// what a move has the drawn body sit on or turn into
export function findMount(fighter) {
  if (fighter.state !== 'signature' && fighter.state !== 'super') return ON_FOOT;
  return findLook(fighter.ability.key).mount?.(fighter) ?? ON_FOOT;
}

// radians the move has the whole view rolled by
export function findTilt(fighter) {
  if (fighter.state !== 'signature' && fighter.state !== 'super') return 0;
  return findLook(fighter.ability.key).tilt?.(fighter) ?? 0;
}

// how the one a move has hold of is drawn, on top of their own way. holder: the other fighter
export function findCarry(fighter, holder) {
  if (fighter.state !== 'held' || !holder?.ability) return LEVEL;
  return findLook(holder.ability.key).carried?.(holder, fighter) ?? LEVEL;
}

// a cue, or how to find it, for every state of the sim
const CUES = Object.freeze({
  idle: loop('idle'), run: cueGroundMove, hover: GLIDING, fly: loop('fly'), dash: loop('fly'),
  block: once('block'),
  attack: cueBlow,
  smashCharge: once('smashCharge'),
  smash: cueBlow,
  chase: loop('chase'),
  charge: loop('charge'),
  shotAim: AIMING, shotCharge: AIMING, shoot: cueBlow,
  shove: SHOVING, clash: PUSHING,
  throw: cueThrow,
  drink: once('drink', { fade: SMOOTH, at: spread(HEAL_TICKS) }),
  signature: cueAbility, super: cueAbility,
  held: ABILITY_CUES.held,
  stunned: cueHit,
  dazed: cueDaze,
  launched: loop('launched', { fade: SNAPPY }), tumble: loop('launched'),
  down: once('down', { fade: SETTLE }),
  getUp: once('getUp', { fade: SMOOTH, at: spread(GET_UP_TICKS) }),
  ko: once('ko'),
});

// the parts of the entrance and of the end of a match
const PART_CUES = Object.freeze({
  intro: once('intro', { fade: SMOOTH }),
  victory: once('victory', { fade: SMOOTH }),
  defeat: once('defeat', { fade: SMOOTH }),
});

export function pickCue(fighter) {
  if (fighter.part) return PART_CUES[fighter.part];
  const cue = CUES[fighter.state];
  return typeof cue === 'function' ? cue(fighter) : cue;
}

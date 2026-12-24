// Which clip of anims.glb a body plays for what the sim says it is doing. fade: seconds the clip
// takes to come in. once: it plays one time, holds its last pose and starts again with every new
// action; any other loops. at: its time follows the sim instead of running by itself. rate: how fast
// it runs.

import { MOVES, SHOTS } from '../sim/moves.js';
import { localizeVelocity } from '../sim/movement.js';
import { GET_UP_TICKS, HEAL_TICKS, perTick } from '../sim/tuning.js';

const SMOOTH = 0.15, SETTLE = 0.1;
const SNAPPY = 2 / 60;    // blows and hits have to show at once
const RUN_PACE = perTick(6);      // the ground speed the feet of the run clip keep up with at rate 1
const RUN_CONE = 0.6;             // share of the speed that has to go forward to run rather than glide

const loop = (clip, changes) => Object.freeze({ clip, fade: SMOOTH, ...changes });
const once = (clip, changes) => loop(clip, { once: true, fade: SNAPPY, ...changes });
const lerp = (from, to, share) => from + (to - from) * share;

// out: the stretch of a blow's clip, in seconds, in which the fist, the foot or the shot is out
const BLOWS = Object.freeze({
  jab: { clip: 'jab', out: [0.2, 0.33] },
  cross: { clip: 'cross', out: [0.27, 0.46] },
  hook: { clip: 'hook', out: [0.2, 0.3] },
  kick: { clip: 'kick', out: [0.24, 0.36] },
  smash: { clip: 'smash', out: [0.14, 0.24] },
  chaseHit: { clip: 'smash', out: [0.14, 0.24] },
  smallShot: { clip: 'shoot', out: [0.3, 0.42] },
  bigShot: { clip: 'shoot', out: [0.3, 0.42] },
});
const SHOT_DRAWN = 0.15;    // seconds into the shoot clip with the hands drawn back

// the limb is out exactly while the blow can land, or the shot leaves, so the sim's timing shows
function followBlow({ attack: { name, tick } }, duration) {
  const { startup, active = 0, recovery } = MOVES[name] ?? SHOTS[name];
  const [from, to] = BLOWS[name].out;
  if (tick < startup) return lerp(0, from, tick / startup);
  if (tick < startup + active) return lerp(from, to, (tick - startup) / active);
  return lerp(to, duration, Math.min(1, (tick - startup - active) / recovery));
}

const spread = ticks => ({ stateTicks }, duration) => duration * Math.min(1, stateTicks / ticks);

const BLOW_CUES = Object.freeze(Object.fromEntries(
  Object.entries(BLOWS).map(([name, { clip }]) => [name, once(clip, { at: followBlow })])));
const HIT_CUES = Object.freeze([once('hitHead'), once('hitGut')]);
const AIMING = once('shoot', { at: () => SHOT_DRAWN });
const RUNNING = loop('run'), GLIDING = loop('hover');

const cueBlow = ({ attack }) => BLOW_CUES[attack.name];

// hits in a row take turns between the two reactions
const cueHit = ({ action }) => HIT_CUES[action % HIT_CUES.length];

// sideways and backwards the feet leave the ground, since running legs would slide
function cueGroundMove(fighter) {
  const { ahead, right } = localizeVelocity({ vel: fighter.vel, heading: fighter.yaw });
  const speed = Math.hypot(ahead, right);
  return ahead > speed * RUN_CONE ? { ...RUNNING, rate: speed / RUN_PACE } : GLIDING;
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
  drink: once('drink', { fade: SMOOTH, at: spread(HEAL_TICKS) }),
  stunned: cueHit,
  dazed: loop('dazed', { fade: SNAPPY }),
  launched: loop('launched', { fade: SNAPPY }), tumble: loop('launched'),
  down: once('down', { fade: SETTLE }),
  getUp: once('getUp', { fade: SMOOTH, at: spread(GET_UP_TICKS) }),
  ko: once('ko'),
});

export function pickCue(fighter) {
  const cue = CUES[fighter.state];
  return typeof cue === 'function' ? cue(fighter) : cue;
}

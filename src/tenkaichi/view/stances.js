// What a body shows in each state of the sim until every state has a clip of its own. clip: stand is
// idle on the ground and hover in the air. share: how far into the clip it is held; null lets it play.
// tilt: radians the body tips back. sink: metres the hips drop. fade: seconds the clip takes to come in.

import { MOVES, SHOTS } from '../sim/moves.js';

const SMOOTH = 0.15, SNAPPY = 1 / 30;
const LYING = Math.PI / 2, LYING_SINK = 0.85;

// in the punch clip the hands are up in guard at first, the right arm is out in the middle, then comes back
const GUARD = 0, DRAWN = 0.15, OUT = 0.3, HELD_OUT = 0.45, COMING_BACK = 0.65;

const lerp = (from, to, share) => from + (to - from) * share;

// the arm is out while the blow can land, or the shot leaves, so the sim's timing shows
function followBlow({ attack: { name, tick } }) {
  const { startup, active = 0, recovery } = MOVES[name] ?? SHOTS[name];
  if (tick < startup) return lerp(DRAWN, OUT, tick / startup);
  if (tick < startup + active) return HELD_OUT;
  return lerp(COMING_BACK, 1, Math.min(1, (tick - startup - active) / recovery));
}

const PLAIN = Object.freeze({ share: null, tilt: 0, sink: 0, fade: SMOOTH });
const play = (clip, changes) => Object.freeze({ ...PLAIN, clip, ...changes });
const hold = (share, changes) => play('punch', { share, fade: SNAPPY, ...changes });
const tipped = (clip, tilt, changes) => play(clip, { tilt, fade: SNAPPY, ...changes });

export const STANCES = Object.freeze({
  idle: play('idle'), run: play('run'), hover: play('hover'), fly: play('fly'), dash: play('fly'),
  block: hold(GUARD),
  attack: hold(followBlow),
  smashCharge: hold(GUARD, { tilt: 0.2 }),
  smash: hold(followBlow),
  chase: play('fly'),
  charge: play('stand'),
  shotAim: hold(HELD_OUT), shotCharge: hold(HELD_OUT), shoot: hold(followBlow),
  drink: play('stand'),
  stunned: tipped('stand', 0.25), dazed: tipped('stand', 0.15),
  launched: tipped('fly', 1.2), tumble: tipped('hover', 1),
  down: tipped('idle', LYING, { sink: LYING_SINK }),
  getUp: play('idle', { tilt: 0.5, sink: 0.3 }),
  ko: tipped('idle', LYING, { sink: LYING_SINK }),
});

const standIn = ({ pos }) => (pos.y > 0 ? 'hover' : 'idle');
export const pickClip = ({ clip }, fighter) => (clip === 'stand' ? standIn(fighter) : clip);
export const pickShare = ({ share }, fighter) => (typeof share === 'function' ? share(fighter) : share);

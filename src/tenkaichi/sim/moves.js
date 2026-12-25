// The melee blows, punches and kicks, and the shots. Times are in ticks, speeds in metres per tick.
// reach: how far apart the two bodies' surfaces may be when the blow lands.
// lunge: from how far the attacker closes in during the blow, at lungeSpeed.
// A blow with a launch speed (or a slowest and a fastest, by how long it was charged) sends them
// flying; one without stuns them for `stun` ticks and pushes. chaseable: they can be chased.
// way: where it sends them whatever the line between the two, see hits.js.
// smashes: holding melee turns it into a smash.
// event: what else is reported when it gets through, for the sounds and effects.

import { CHASE_SPEED, perTick } from './tuning.js';

const BLOW = { reach: 0.3, lunge: 2, lungeSpeed: perTick(30), push: perTick(6), blockstun: 10, guardDamage: 8 };
const PUNCH = { ...BLOW, smashes: true };
const KICK = {
  ...BLOW, startup: 7, active: 4, recovery: 18, damage: 3, stun: 22, reach: 0.5, lunge: 2.4, push: perTick(7), guardDamage: 10,
};
const FINISHER = { ...BLOW, startup: 8, active: 4, recovery: 20, guardDamage: 14, blockstun: 16 };
const FINISHING_KICK = { ...FINISHER, reach: KICK.reach, lunge: KICK.lunge };

export const MOVES = Object.freeze({
  jab:   { ...PUNCH, lungeSpeed: CHASE_SPEED, startup: 4, active: 3, recovery: 14, damage: 2, stun: 18 },
  cross: { ...PUNCH, startup: 5, active: 3, recovery: 15, damage: 2, stun: 18 },
  hook:  { ...PUNCH, startup: 5, active: 4, recovery: 16, damage: 2, stun: 20, guardDamage: 10 },
  lowKick:  { ...KICK, lungeSpeed: CHASE_SPEED },
  midKick:  KICK,
  highKick: { ...KICK, startup: 8 },
  straight: { ...FINISHER, startup: 7, recovery: 18, damage: 3, launch: perTick(15) },
  haymaker: { ...FINISHER, damage: 4, launch: perTick(26) },
  roundhouse: { ...FINISHING_KICK, damage: 4, launch: perTick(26) },
  risingKick: { ...FINISHING_KICK, damage: 3, launch: perTick(30), way: 'up', chaseable: true },
  spinKick: { ...FINISHING_KICK, startup: 9, damage: 4, launch: perTick(28), way: 'left' },
  axeKick:  { ...FINISHING_KICK, startup: 9, damage: 4, launch: perTick(30), way: 'down' },
  smash: {
    ...BLOW, startup: 10, active: 4, recovery: 24, damage: 9,
    launch: [perTick(36), perTick(47)], chaseable: true, guardDamage: 50, blockstun: 24,
  },
  chaseHit: {
    ...BLOW, startup: 5, active: 4, recovery: 14, damage: 4, reach: 0.6, lunge: 4, lungeSpeed: CHASE_SPEED,
    launch: perTick(33), chaseable: true, catchesFlying: true,
    answerable: true,    // REPLY ALL, see hits.js
  },
  // the point-blank blast that ends a combo, on the shot button
  blast: {
    ...BLOW, startup: 6, active: 4, recovery: 24, damage: 6, reach: 0.6, lunge: 4, lungeSpeed: CHASE_SPEED,
    launch: perTick(28), catchesFlying: true, guardDamage: 20, blockstun: 20, event: 'blasted',
  },
});

// What each press of a string throws, P for melee and K for kick; the last one goes by the whole string
const STRING_STEPS = Object.freeze([
  { P: 'jab', K: 'lowKick' }, { P: 'cross', K: 'midKick' }, { P: 'hook', K: 'highKick' },
]);
const FINISHERS = Object.freeze({ PPPP: 'straight', PPPK: 'risingKick', PKPK: 'spinKick', KKKK: 'axeKick' });
const PLAIN_FINISHERS = Object.freeze({ P: 'haymaker', K: 'roundhouse' });

// the blow for that button after a string of others, or null when it is full
export function pickBlow(string, button) {
  if (string.length > STRING_STEPS.length) return null;
  return STRING_STEPS[string.length]?.[button] ?? FINISHERS[string + button] ?? PLAIN_FINISHERS[button];
}

// the first blow of a string: still to turn into a throw should the other button follow at once
export const isOpener = ({ string }) => string.length === 1;

// A shot leaves after startup. turn: radians a tick it can home by. life: ticks before it dies out.
// radius: of the orb. rockDamage: what it takes off a rock it hits.
export const SHOTS = Object.freeze({
  smallShot: {
    startup: 8, recovery: 20, damage: 3, speed: perTick(30), turn: perTick(1.8), radius: 0.25, life: 120,
    stun: 14, push: perTick(4), blockstun: 8, guardDamage: 6, rockDamage: 0,
  },
  bigShot: {
    startup: 14, recovery: 30, damage: 9, speed: perTick(18), turn: perTick(1.8), radius: 0.8, life: 180,
    launch: perTick(24), push: perTick(8), blockstun: 24, guardDamage: 30, rockDamage: 100,
  },
});

export const lengthOf = move => move.startup + (move.active ?? 0) + move.recovery;
export const isActive = (move, tick) => tick >= move.startup && tick < move.startup + move.active;

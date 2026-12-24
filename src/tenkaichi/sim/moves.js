// The melee blows. Times are in ticks, speeds in metres per tick.
// reach: how far apart the two bodies' surfaces may be when the blow lands.
// lunge: from how far the attacker closes in during the blow, at lungeSpeed.
// A blow with a launch speed (or a slowest and a fastest, by how long it was charged) sends them
// flying; one without stuns them for `stun` ticks and pushes. chaseable: they can be chased.
// next: the blow a buffered press follows with. smashes: holding melee turns it into a smash.

import { CHASE_SPEED, perTick } from './tuning.js';

const BLOW = { reach: 0.3, lunge: 2, lungeSpeed: perTick(30), push: perTick(6), blockstun: 10, guardDamage: 8 };
const STRING_BLOW = { ...BLOW, smashes: true };

export const MOVES = Object.freeze({
  jab:   { ...STRING_BLOW, startup: 4, active: 3, recovery: 14, damage: 2, stun: 18, next: 'cross' },
  cross: { ...STRING_BLOW, startup: 5, active: 3, recovery: 15, damage: 2, stun: 18, next: 'hook' },
  hook:  { ...STRING_BLOW, startup: 5, active: 4, recovery: 16, damage: 2, stun: 20, guardDamage: 10, next: 'kick' },
  kick:  { ...BLOW, startup: 7, active: 4, recovery: 18, damage: 3, launch: perTick(15), guardDamage: 14, blockstun: 16 },
  smash: {
    ...BLOW, startup: 10, active: 4, recovery: 24, damage: 9,
    launch: [perTick(36), perTick(47)], chaseable: true, guardDamage: 50, blockstun: 24,
  },
  chaseHit: {
    ...BLOW, startup: 5, active: 4, recovery: 14, damage: 4, reach: 0.6, lunge: 4, lungeSpeed: CHASE_SPEED,
    launch: perTick(33), chaseable: true, catchesFlying: true,
  },
});

export const lengthOf = move => move.startup + move.active + move.recovery;
export const isActive = (move, tick) => tick >= move.startup && tick < move.startup + move.active;

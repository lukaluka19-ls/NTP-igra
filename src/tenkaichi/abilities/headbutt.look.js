// KORNER HEADBUTT: the shout, the charge head first with a blue streak behind it, the butt and the
// straightening up.

import * as THREE from 'three';
import { BUTT_TICKS, SHOUT_TICKS } from './headbutt.rules.js';
import { drawStreak } from './streak.look.js';

const STREAK = Object.freeze([0.2, 0.55, 1]);
const CHARGE_TIP = 0.75, BUTT_TIP = 0.5;    // radians the body tips forward
const AIRBORNE = 0.3;                       // metres off the ground
const RECOIL = 2;                           // the clip's span in butts, so that the body stays bent

const rest = ({ pos }) => ({ clip: pos.y > AIRBORNE ? 'hover' : 'idle' });

const POSES = Object.freeze({
  stance: () => ({ clip: 'charge', from: 0, to: SHOUT_TICKS }),
  run: ({ pos }) => ({ clip: pos.y > AIRBORNE ? 'fly' : 'run' }),
  butt: ({ ability }) => ({ clip: 'hitGut', from: ability.since, to: ability.since + BUTT_TICKS * RECOIL }),
  recover: rest,
});

const TIPS = Object.freeze({ run: CHARGE_TIP, butt: BUTT_TIP });

function create() {
  const object = new THREE.Group();
  const show = ({ casters, glows }) => casters.filter(({ ability }) => ability.phase === 'run')
    .forEach(caster => drawStreak(glows, caster, STREAK));
  return { object, show, dispose: () => object.removeFromParent() };
}

export const headbuttLook = Object.freeze({
  sounds: Object.freeze({ butted: 'thud' }),
  // a move just begun has no phase yet
  pose: fighter => POSES[fighter.ability.phase ?? 'stance'](fighter),
  turn: ({ ability }) => ({ yaw: 0, pitch: TIPS[ability.phase] ?? 0 }),
  create,
});

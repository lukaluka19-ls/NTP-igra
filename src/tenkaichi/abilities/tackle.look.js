// SLIDING TACKLE: the crouch, the slide with a streak behind it, the kicks that keep them up and the
// scramble back to the feet.

import * as THREE from 'three';
import { KICK_EVERY } from './tackle.rules.js';
import { drawStreak } from './streak.look.js';

const STREAK = Object.freeze([1, 0.6, 0.15]);
const AIRBORNE = 0.3;                        // metres off the ground
const TIPPED = -1.1, SWAY = 0.3, SWAY_RATE = 0.4;    // radians the one juggled lies back and rocks

const rest = ({ pos }) => ({ clip: pos.y > AIRBORNE ? 'hover' : 'idle' });

// the foot is out, half way through the clip, on the tick of each kick
function kick({ ability, stateTicks }) {
  const beat = ability.since + Math.round((stateTicks - ability.since) / KICK_EVERY) * KICK_EVERY;
  return { clip: 'kick', from: beat - KICK_EVERY / 2, to: beat + KICK_EVERY / 2 };
}

const POSES = Object.freeze({
  stance: () => ({ clip: 'charge' }),
  run: () => ({ clip: 'slide' }),
  grab: () => ({ clip: 'slide' }),
  juggle: kick,
  open: rest,
});

function create() {
  const object = new THREE.Group();
  const show = ({ casters, glows }) => casters.filter(({ ability }) => ability.phase === 'run')
    .forEach(caster => drawStreak(glows, caster, STREAK));
  return { object, show, dispose: () => object.removeFromParent() };
}

export const tackleLook = Object.freeze({
  sounds: Object.freeze({ seized: 'thud', juggled: 'kickball' }),
  // a move just begun has no phase yet
  pose: fighter => POSES[fighter.ability.phase ?? 'stance'](fighter),
  carried: ({ stateTicks }) => ({ yaw: 0, pitch: TIPPED + SWAY * Math.sin(stateTicks * SWAY_RATE) }),
  create,
});

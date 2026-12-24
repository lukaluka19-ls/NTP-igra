// The pumpkin: held over the head, tumbling through the air, then stuck on the head it met for as long
// as that stays heavy.

import * as THREE from 'three';
import { LAST_TICK, THROW_AT } from './pumpkin.rules.js';
import { createPart, createPropPool } from './shapes.look.js';

const ORANGE = '#f57c00', RIB = '#e65100', STEM = '#33691e';
const HELD_HEIGHT = 2.3;       // metres above the feet
const ON_HEAD = 0.45;          // metres above the head's bone
const TUMBLE = 0.2;            // radians a tick
const RIBS = 6;
const POOL = 14;               // of both fighters' in the air and in hand, and one on each head

export function buildPumpkin() {
  const lobe = i => {
    const angle = i / RIBS * Math.PI * 2;
    const solid = new THREE.SphereGeometry(0.2, 12, 10).scale(1, 1.25, 1);
    return createPart(solid, i % 2 ? RIB : ORANGE, [Math.sin(angle) * 0.14, 0, Math.cos(angle) * 0.14]);
  };
  return [
    ...Array.from({ length: RIBS }, (_, i) => lobe(i)),
    createPart(new THREE.CylinderGeometry(0.035, 0.06, 0.18, 8), STEM, [0.02, 0.3, 0], [0, 0, -0.3]),
  ];
}

function create() {
  const pumpkins = createPropPool(buildPumpkin(), POOL);

  function hold({ pos, yaw, stateTicks }) {
    if (stateTicks < THROW_AT) pumpkins.place(pos.x, pos.y + HELD_HEIGHT, pos.z, 0, yaw);
  }

  const fly = ({ pos, vel, age }) => pumpkins.place(pos.x, pos.y, pos.z, age * TUMBLE, Math.atan2(vel.x, vel.z));

  function show({ match, casters, heads }) {
    pumpkins.begin();
    casters.forEach(hold);
    match.shots.filter(shot => shot.name === 'pumpkin').forEach(fly);
    match.fighters.forEach(({ heavyHead, yaw }, i) => {
      if (heavyHead > 0) pumpkins.place(heads[i].x, heads[i].y + ON_HEAD, heads[i].z, 0, yaw);
    });
    pumpkins.end();
  }
  return { object: pumpkins.object, show, dispose: pumpkins.dispose };
}

export const pumpkinLook = Object.freeze({
  shapes: Object.freeze(['pumpkin']),
  sounds: Object.freeze({ began: 'lock' }),
  pose: () => ({ clip: 'throwOver', from: 0, to: LAST_TICK }),
  create,
});

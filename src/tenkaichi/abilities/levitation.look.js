// LEVITATION SLAM: the mind gathers over the head while rings close in on the other one, which is the
// time to guard; then they hang in a violet light and are flung from side to side.

import * as THREE from 'three';
import { PATH, TAKE_AT } from './levitation.rules.js';
import { createPart, createPropPool } from './shapes.look.js';

const VIOLET = '#b46bff';
const MIND = Object.freeze([0.55, 0.3, 1]);
const ABOVE_HEAD = 0.3;                      // metres over the head's bone
const CHEST = 1;                             // metres above the feet
const WIDE = 2.4, TIGHT = 0.5;               // metres: the ring round them, as it begins and as it takes hold
const MOTES = 8;
const SWAY = 0.3, SWAY_RATE = 0.3;           // radians, and radians a tick
const HOVER_SHARE = 0.5;                     // of the cast clip: both hands thrust out
const POOL = 2;                              // one for each fighter

const buildRing = () => [createPart(new THREE.TorusGeometry(1, 0.035, 6, 36), VIOLET, [0, 0, 0], [Math.PI / 2, 0, 0])];

function create() {
  const rings = createPropPool(buildRing(), POOL, { emissive: VIOLET, emissiveIntensity: 0.8 });
  const meshes = rings.object.children;

  // a ring of this many metres round a body, the pool's `used`th
  function placeRing(used, { pos }, metres) {
    meshes[used]?.scale.setScalar(metres);
    rings.place(pos.x, pos.y + CHEST, pos.z);
  }

  function gather(glows, head, { stateTicks }) {
    const share = stateTicks / TAKE_AT;
    glows.add(head.x, head.y + ABOVE_HEAD, head.z, MIND, 0.3 + 0.8 * share, 0.9);
  }

  function hang(glows, { pos }, time) {
    glows.add(pos.x, pos.y + CHEST, pos.z, MIND, 2.6, 0.45);
    for (let k = 0; k < MOTES; k++) {
      const angle = time * 0.1 + k * Math.PI * 2 / MOTES;
      glows.add(pos.x + Math.cos(angle) * 0.8, pos.y + CHEST + Math.sin(angle * 2) * 0.5, pos.z + Math.sin(angle) * 0.8,
        MIND, 0.3, 0.9);
    }
  }

  function show({ match, casters, heads, glows, time }) {
    rings.begin();
    casters.forEach((caster, used) => {
      const index = match.fighters.indexOf(caster), foe = match.fighters[1 - index];
      if (caster.stateTicks < TAKE_AT) {
        gather(glows, heads[index], caster);
        placeRing(used, foe, WIDE + (TIGHT - WIDE) * caster.stateTicks / TAKE_AT);
      } else if (caster.ability.isCaught && foe.state === 'held') hang(glows, foe, time);
    });
    rings.end();
  }
  return { object: rings.object, show, dispose: rings.dispose };
}

const pose = ({ stateTicks }) => (stateTicks < TAKE_AT ? { clip: 'charge' } : { clip: 'cast', share: HOVER_SHARE });

// on their back in the air, swaying
const carried = ({ stateTicks }) => ({
  yaw: 0, pitch: stateTicks < PATH[0].until ? -Math.PI / 4 : -Math.PI / 2 + SWAY * Math.sin(stateTicks * SWAY_RATE),
});

export const levitationLook = Object.freeze({
  sounds: Object.freeze({ began: 'tick', seized: 'lock', slammed: 'crash' }),
  pose,
  carried,
  create,
});

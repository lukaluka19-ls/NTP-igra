// ARENA LIFT: the caster crouches and heaves, the whole view tips while the arena is up, and dust
// flies from under the one who slides.

import * as THREE from 'three';
import { HEAVE_AT } from './lift.rules.js';

const ANGLE = 0.13;             // radians the view is rolled, as the 2D arena is
const SLIPPING = -0.35;         // radians the one sliding leans back
const DUST = Object.freeze([0.75, 0.6, 0.42]);
const PUFFS = 14;

// puffs trailing back up the slope from their feet, or from their seat in the air
function kickUpDust(glows, { pos }, { way }, time) {
  for (let k = 0; k < PUFFS; k++) {
    const trail = (time * 3 + k * 7) % 100 / 100, side = ((k * 37) % 11 - 5) / 10;
    glows.add(pos.x - way.x * trail * 3 + way.z * side, pos.y + 0.15 + trail * 0.6, pos.z - way.z * trail * 3 - way.x * side,
      DUST, 0.35 + trail * 0.5, 1 - trail);
  }
}

// no model of its own: the dust is made of the glows that everything shares
function create() {
  const object = new THREE.Group();
  function show({ match, casters, glows, time }) {
    casters.forEach(caster => {
      const victim = match.fighters.find(fighter => fighter !== caster && fighter.state === 'held');
      if (victim && caster.ability.slide) kickUpDust(glows, victim, caster.ability.slide, time);
    });
  }
  return { object, show, dispose: () => object.removeFromParent() };
}

export const liftLook = Object.freeze({
  sounds: Object.freeze({ heaved: 'heavy', seized: 'whoosh', slammed: 'crash' }),
  tilt: ({ ability }) => (ability.isTilted ? ANGLE : 0),
  carried: () => ({ yaw: 0, pitch: SLIPPING }),
  pose: ({ stateTicks }) => (stateTicks < HEAVE_AT
    ? { clip: 'charge', from: 0, to: HEAVE_AT }
    : { clip: 'flex', share: 0.5 }),
  create,
});

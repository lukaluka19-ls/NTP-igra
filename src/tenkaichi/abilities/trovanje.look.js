// The poison: a green glob with drops trailing it. Whoever is poisoned gives off green bubbles.

import * as THREE from 'three';
import { createPart, createPropPool, placeAlong } from './shapes.look.js';
import { LAST_TICK } from './trovanje.rules.js';

const SLIME = '#6fe01f', DARK = '#2f8f0e';
const BUBBLE = Object.freeze([0.4, 1, 0.15]);
const POOL = 12;    // of both fighters' in the air, from wall to wall

// flies towards +z, so the drops are behind
function buildGlob() {
  const drop = (radius, colour, at) => createPart(new THREE.SphereGeometry(radius, 10, 8), colour, at);
  return [
    drop(0.3, SLIME, [0, 0, 0]),
    drop(0.19, DARK, [0.08, 0.05, -0.3]),
    drop(0.13, SLIME, [-0.09, -0.04, -0.55]),
    drop(0.08, DARK, [0.02, 0.03, -0.76]),
  ];
}

function create() {
  const globs = createPropPool(buildGlob(), POOL, { roughness: 0.2, emissive: DARK, emissiveIntensity: 0.6 });

  function show({ match }) {
    globs.begin();
    match.shots.filter(shot => shot.name === 'poison').forEach(shot => placeAlong(globs, shot, shot.age * 0.3));
    globs.end();
  }
  return { object: globs.object, show, dispose: globs.dispose };
}

export const trovanjeLook = Object.freeze({
  shapes: Object.freeze(['poison']),
  sounds: Object.freeze({ began: 'glug' }),
  burnColour: BUBBLE,
  label: 'Poisoned',
  pose: () => ({ clip: 'throwForward', from: 0, to: LAST_TICK }),
  create,
});

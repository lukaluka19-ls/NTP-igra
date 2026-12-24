// The riff: the guitar in the hands while it is played, rings of sound that fly, and notes circling the
// head of whoever it has made dizzy.

import * as THREE from 'three';
import { aheadOf } from '../sim/body.js';
import { createPart, createPropPool, groupPools, placeAlong } from './shapes.look.js';

const WOOD = '#c0651c', NECK = '#4e342e', PICKGUARD = '#f5f5f5';
const GOLD = '#ffd54f', CORAL = '#ff8a65', SKY = '#81d4fa';
const HELD = Object.freeze({ ahead: 0.32, height: 1.05 });    // metres from the feet
const ABOVE_HEAD = 0.34;                                     // metres over the head's bone
const CIRCLING = 0.09, ROLLING = 0.12;                       // radians a tick

// across the body, the neck towards +x
function buildGuitar() {
  const bout = (radius, x) => createPart(new THREE.CylinderGeometry(radius, radius, 0.09, 18), WOOD, [x, 0, 0], [Math.PI / 2, 0, 0]);
  return [
    bout(0.21, -0.24), bout(0.16, 0),
    createPart(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 14), PICKGUARD, [-0.17, 0, 0.05], [Math.PI / 2, 0, 0]),
    createPart(new THREE.BoxGeometry(0.55, 0.07, 0.05), NECK, [0.4, 0, 0.02]),
    createPart(new THREE.BoxGeometry(0.15, 0.11, 0.05), NECK, [0.74, 0, 0.02]),
  ];
}

// flies towards +z: the rings stand across the way, the widest in front
function buildWave() {
  return [[0.62, 0, GOLD], [0.45, -0.3, CORAL], [0.28, -0.6, SKY]].map(([radius, back, colour]) =>
    createPart(new THREE.TorusGeometry(radius, 0.04, 6, 28), colour, [0, 0, back]));
}

// three notes on a circle round the middle
function buildNotes() {
  return [GOLD, CORAL, SKY].flatMap((colour, i) => {
    const angle = i / 3 * Math.PI * 2, x = Math.sin(angle) * 0.42, z = Math.cos(angle) * 0.42;
    return [
      createPart(new THREE.SphereGeometry(0.07, 8, 6).scale(1.3, 0.9, 1), colour, [x, 0, z]),
      createPart(new THREE.BoxGeometry(0.025, 0.24, 0.025), colour, [x + 0.075, 0.12, z]),
      createPart(new THREE.BoxGeometry(0.1, 0.035, 0.025), colour, [x + 0.12, 0.22, z], [0, 0, -0.4]),
    ];
  });
}

const WAVES = 12;    // of both fighters' in the air, from wall to wall
const createLit = (parts, count) => createPropPool(parts, count, { emissive: '#ffffff', emissiveIntensity: 0.15 });

function create() {
  const guitars = createPropPool(buildGuitar(), 2);
  const waves = createLit(buildWave(), WAVES), notes = createLit(buildNotes(), 2);
  const props = groupPools([guitars, waves, notes]);

  function play({ pos, yaw, boost }) {
    const ahead = aheadOf(yaw), size = boost?.size ?? 1;
    guitars.place(pos.x + ahead.x * HELD.ahead * size, pos.y + HELD.height * size, pos.z + ahead.z * HELD.ahead * size,
      0, yaw, 0.35, size);
  }

  function show({ match, casters, heads, time }) {
    props.begin();
    casters.forEach(play);
    match.shots.filter(shot => shot.name === 'riff').forEach(shot => placeAlong(waves, shot, shot.age * ROLLING));
    match.fighters.forEach(({ reversed, reversedKey }, i) => {
      if (reversed > 0 && reversedKey === 'guitar') notes.place(heads[i].x, heads[i].y + ABOVE_HEAD, heads[i].z, 0, time * CIRCLING);
    });
    props.end();
  }
  return { object: props.object, show, dispose: props.dispose };
}

export const guitarLook = Object.freeze({
  shapes: Object.freeze(['riff']),
  sounds: Object.freeze({ began: 'tick' }),
  pose: () => ({ clip: 'strum' }),
  create,
});

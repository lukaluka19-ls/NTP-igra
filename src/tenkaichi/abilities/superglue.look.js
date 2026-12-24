// SUPERGLUE: the tube in both hands with a blob swelling at its nozzle, the blob in the air, and the
// glue set round the legs of whoever it has stuck, with a pool under them on the ground.

import * as THREE from 'three';
import { aheadOf } from '../sim/body.js';
import { createEllipsoid, createPart, createPropPool, groupPools } from './shapes.look.js';
import { FIRE_AT } from './superglue.rules.js';

const GLUE = '#f4efdc', TUBE = '#f5f5f5', LABEL = '#1565c0', CAP = '#ef6c00';
const HELD = Object.freeze({ ahead: 0.42, height: 1.2 });    // metres from the feet
const NOZZLE = 0.32;                                         // metres beyond the tube's middle
const ROLL = 0.12;                                           // radians a tick
const GROW_TICKS = 10, MELT_TICKS = 15;                      // of the glue round the legs
const POOL_HEIGHT = 0.04;                                    // metres above the ground
const BLOBS = 4, STUCK = 2;

// lies along +z, the nozzle in front
function buildTube() {
  const lying = [Math.PI / 2, 0, 0];
  return [
    createPart(new THREE.CylinderGeometry(0.11, 0.13, 0.4, 14), TUBE, [0, 0, 0], lying),
    createPart(new THREE.CylinderGeometry(0.133, 0.133, 0.16, 14), LABEL, [0, 0, -0.04], lying),
    createPart(new THREE.ConeGeometry(0.07, 0.14, 12), CAP, [0, 0, 0.26], lying),
  ];
}

// a lumpy ball about a metre across
const buildBlob = () => [
  [0, 0, 0, 0.45], [0.28, 0.12, -0.1, 0.24], [-0.26, -0.14, 0.05, 0.22], [0.05, 0.3, 0.12, 0.2], [-0.08, -0.05, -0.34, 0.26],
].map(([x, y, z, radius]) => createEllipsoid([radius, radius, radius], GLUE, [x, y, z]));

// round the legs, up to the waist, its foot on the floor
const buildMound = () => [
  createEllipsoid([0.55, 0.24, 0.55], GLUE, [0, 0.16, 0]),
  createEllipsoid([0.34, 0.36, 0.34], GLUE, [0.1, 0.46, 0.04]),
  createEllipsoid([0.3, 0.3, 0.3], GLUE, [-0.14, 0.58, -0.04]),
  createEllipsoid([0.16, 0.24, 0.16], GLUE, [0.14, 0.8, 0.08]),
];

const buildPool = () => [createPart(new THREE.CylinderGeometry(1.2, 1.3, 0.05, 24), GLUE)];

const createWet = (parts, count) =>
  createPropPool(parts, count, { roughness: 0.2, emissive: GLUE, emissiveIntensity: 0.2 });

const isStuck = ({ state, dazeHits, dazeKey }) => state === 'dazed' && dazeHits > 0 && dazeKey === 'superglue';

// from 0 to 1: it grows in over the first ticks and melts away over the last
const measureSet = ({ stateTicks, stun }) => Math.min(1, (stateTicks + 1) / GROW_TICKS, (stun + 1) / MELT_TICKS);

function create() {
  const tubes = createPropPool(buildTube(), STUCK), blobs = createWet(buildBlob(), BLOBS);
  const mounds = createWet(buildMound(), STUCK), pools = createWet(buildPool(), STUCK);
  const props = groupPools([tubes, blobs, mounds, pools]);

  function squeeze({ pos, yaw, stateTicks }) {
    const ahead = aheadOf(yaw);
    const x = pos.x + ahead.x * HELD.ahead, y = pos.y + HELD.height, z = pos.z + ahead.z * HELD.ahead;
    tubes.place(x, y, z, 0, yaw);
    if (stateTicks >= FIRE_AT) return;
    blobs.place(x + ahead.x * NOZZLE, y, z + ahead.z * NOZZLE, 0, yaw, 0, 0.15 + 0.6 * stateTicks / FIRE_AT);
  }

  const fly = ({ pos, age }) => blobs.place(pos.x, pos.y, pos.z, age * ROLL, age * ROLL, 0, 1.3);

  function set(fighter) {
    if (!isStuck(fighter)) return;
    const { pos, yaw } = fighter, amount = measureSet(fighter);
    mounds.place(pos.x, pos.y, pos.z, 0, yaw, 0, amount);
    if (pos.y === 0) pools.place(pos.x, POOL_HEIGHT, pos.z, 0, yaw, 0, amount);
  }

  function show({ match, casters }) {
    props.begin();
    casters.forEach(squeeze);
    match.shots.filter(shot => shot.name === 'glue').forEach(fly);
    match.fighters.forEach(set);
    props.end();
  }
  return { object: props.object, show, dispose: props.dispose };
}

export const superglueLook = Object.freeze({
  shapes: Object.freeze(['glue']),
  sounds: Object.freeze({ squeezed: 'glug' }),
  // how the one it has stuck stands, and the word on the HUD
  dazed: Object.freeze({ clip: 'idle', share: 0, label: 'Glued' }),
  pose: ({ stateTicks }) => (stateTicks < FIRE_AT / 2
    ? { clip: 'grab', from: 0, to: FIRE_AT }
    : { clip: 'throwForward', from: FIRE_AT / 2, to: FIRE_AT * 3 / 2 }),
  create,
});

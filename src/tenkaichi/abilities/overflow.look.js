// STACK OVERFLOW: heaps of HISTORY books tumbling out of the sky, each with a ring on the floor under
// it that shows where it will come down.

import * as THREE from 'three';
import { buildBook } from './book.look.js';
import { FIRST_AT, HEAPS, HEAP_RADIUS } from './overflow.rules.js';
import { createPart, createPropPool, groupPools } from './shapes.look.js';

const RING = '#ff3d00';
const TURN = 0.06;             // radians a tick
const PULSE = 0.3;             // radians a tick
const POOL = HEAPS * 2;        // of both fighters'
// where each book of a heap is, [x, y, z] metres from its middle, and how it lies, [pitch, yaw, roll]
const SCATTER = Object.freeze([
  [[0, 0, 0], [0.5, 0.3, 0.2]], [[0.85, 0.3, 0.25], [-0.4, 1.9, 0.7]], [[-0.8, 0.15, 0.45], [0.9, 4.1, -0.3]],
  [[0.3, -0.25, -0.9], [-0.7, 2.6, -0.8]], [[-0.45, 0.65, -0.5], [0.2, 5.3, 1.1]], [[0.15, 0.85, 0.7], [1.2, 0.9, -0.5]],
  [[-0.2, -0.55, 0.15], [-1, 3.4, 0.4]],
]);

function buildScattered([at, turn]) {
  const lie = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(...at);
  return buildBook().map(part => part.applyMatrix4(lie));
}

const buildHeap = () => SCATTER.flatMap(buildScattered);
const buildRing = () => [createPart(new THREE.TorusGeometry(HEAP_RADIUS, 0.06, 6, 32), RING, [0, 0, 0], [Math.PI / 2, 0, 0])];

function create() {
  const heaps = createPropPool(buildHeap(), POOL);
  const rings = createPropPool(buildRing(), POOL, { emissive: RING, emissiveIntensity: 0.8 });
  const props = groupPools([heaps, rings]);

  function drop({ pos, floor, age }, time) {
    heaps.place(pos.x, pos.y, pos.z, 0, age * TURN, 0);
    rings.place(pos.x, floor + 0.05, pos.z, 0, 0, 0, 1 + 0.1 * Math.sin(time * PULSE));
  }

  function show({ match, time }) {
    props.begin();
    match.things.filter(thing => thing.key === 'overflow').forEach(heap => drop(heap, time));
    props.end();
  }
  return { object: props.object, show, dispose: props.dispose };
}

export const overflowLook = Object.freeze({
  sounds: Object.freeze({ dropped: 'whoosh', thumped: 'thud' }),
  pose: () => ({ clip: 'flex', from: 0, to: FIRST_AT * 2 }),
  create,
});

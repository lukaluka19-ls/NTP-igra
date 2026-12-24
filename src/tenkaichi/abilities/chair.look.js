// The giant office chair: held over the head, then tumbling through the air.

import * as THREE from 'three';
import { THROW_AT } from './chair.rules.js';
import { createPart, createPropPool } from './shapes.look.js';

const SEAT = '#26262c', MESH = '#15151a', FRAME = '#4a4a55', CHROME = '#b8bcc4', WHEEL = '#101010';
const HELD_HEIGHT = 2.6;     // metres above the feet
const TUMBLE = 0.24;         // radians a tick
const POOL = 12;             // of both fighters' in the air and in hand, from wall to wall
const SPOKES = 5;

const box = (width, height, depth) => new THREE.BoxGeometry(width, height, depth);

function buildBase() {
  return Array.from({ length: SPOKES }, (_, i) => {
    const angle = i / SPOKES * Math.PI * 2, x = Math.sin(angle), z = Math.cos(angle);
    return [
      createPart(box(0.09, 0.07, 0.52), CHROME, [x * 0.26, -0.62, z * 0.26], [0, angle, 0]),
      createPart(new THREE.SphereGeometry(0.08, 8, 6), WHEEL, [x * 0.5, -0.7, z * 0.5]),
    ];
  }).flat();
}

function buildArms() {
  return [-1, 1].flatMap(side => [
    createPart(box(0.07, 0.36, 0.09), FRAME, [side * 0.5, 0.06, -0.05]),
    createPart(box(0.13, 0.07, 0.5), MESH, [side * 0.5, 0.27, 0.02]),
  ]);
}

// about 1.8 m tall, its middle at the seat
function buildChair() {
  return [
    createPart(box(0.92, 0.16, 0.86), SEAT, [0, -0.08, 0]),
    createPart(box(0.8, 0.92, 0.07), MESH, [0, 0.58, -0.47], [-0.12, 0, 0]),
    createPart(box(0.92, 0.09, 0.12), FRAME, [0, 1.06, -0.53], [-0.12, 0, 0]),
    createPart(box(0.62, 0.1, 0.11), FRAME, [0, 0.36, -0.4], [-0.12, 0, 0]),
    createPart(box(0.12, 0.62, 0.07), FRAME, [0, 0.1, -0.48]),
    createPart(new THREE.CylinderGeometry(0.07, 0.07, 0.46, 10), CHROME, [0, -0.39, 0]),
    ...buildArms(),
    ...buildBase(),
  ];
}

function create() {
  const chairs = createPropPool(buildChair(), POOL);

  function hold({ pos, yaw, stateTicks }) {
    if (stateTicks < THROW_AT) chairs.place(pos.x, pos.y + HELD_HEIGHT, pos.z, -0.3, yaw);
  }

  function fly({ pos, vel, age }) {
    chairs.place(pos.x, pos.y, pos.z, age * TUMBLE, Math.atan2(vel.x, vel.z));
  }

  function show({ match, casters }) {
    chairs.begin();
    casters.forEach(hold);
    match.shots.filter(shot => shot.name === 'chair').forEach(fly);
    chairs.end();
  }
  return { object: chairs.object, show, dispose: chairs.dispose };
}

export const chairLook = Object.freeze({
  shapes: Object.freeze(['chair']),
  sounds: Object.freeze({ began: 'lock' }),
  pose: () => ({ clip: 'throwOver', from: 0, to: 40 }),
  create,
});

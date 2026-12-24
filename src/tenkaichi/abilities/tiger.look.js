// The tiger: orange with black stripes, galloping by turns gathered and stretched out, and stretched
// out in the leap. The caster points it on and flexes.

import * as THREE from 'three';
import { CALL_AT, LAST_TICK } from './tiger.rules.js';
import { createPart, createPropPool, groupPools } from './shapes.look.js';

const FUR = '#f28c18', STRIPE = '#1a1208', BELLY = '#fbe9c9', EYE = '#ffe14d', NOSE = '#3a1010';
const BODY_UP = 0.66, BODY_LONG = 1.2, BODY_THICK = 0.3;    // metres
const STRIDE_TICKS = 5;                                     // of each of the two
const BOB = 0.1;                                            // metres the gathered one rides higher
const STEEPEST = 0.8;                                       // radians it tips in a leap
const POOL = 2;    // one for each fighter

const box = (width, height, depth) => new THREE.BoxGeometry(width, height, depth);
const ball = (radius, colour, at) => createPart(new THREE.SphereGeometry(radius, 12, 10), colour, at);
const tube = (radius, length, colour, at, turn) => createPart(new THREE.CylinderGeometry(radius, radius, length, 14), colour, at, turn);

function buildTrunk() {
  const lying = [Math.PI / 2, 0, 0];
  const stripes = [-0.42, -0.2, 0.02, 0.24, 0.44].map(z =>
    createPart(new THREE.TorusGeometry(BODY_THICK, 0.028, 5, 24, Math.PI * 1.5), STRIPE, [0, BODY_UP, z], [0, 0, -Math.PI / 4]));
  return [
    tube(BODY_THICK, BODY_LONG, FUR, [0, BODY_UP, 0], lying),
    ball(BODY_THICK, FUR, [0, BODY_UP, BODY_LONG / 2]),
    ball(BODY_THICK, FUR, [0, BODY_UP, -BODY_LONG / 2]),
    tube(BODY_THICK * 0.7, BODY_LONG * 0.8, BELLY, [0, BODY_UP - 0.13, 0.05], lying),
    ...stripes,
  ];
}

function buildHead() {
  const z = BODY_LONG / 2 + 0.42, y = BODY_UP + 0.24;
  return [
    ball(0.26, FUR, [0, y, z]),
    ball(0.13, BELLY, [0, y - 0.09, z + 0.18]),
    ball(0.035, NOSE, [0, y - 0.04, z + 0.31]),
    ...[-1, 1].flatMap(side => [
      createPart(new THREE.ConeGeometry(0.08, 0.14, 8), FUR, [side * 0.17, y + 0.25, z - 0.04], [0, 0, -side * 0.35]),
      ball(0.04, EYE, [side * 0.1, y + 0.05, z + 0.22]),
      createPart(box(0.02, 0.05, 0.02), STRIPE, [side * 0.1, y + 0.05, z + 0.26]),
      createPart(box(0.03, 0.14, 0.05), STRIPE, [side * 0.07, y + 0.22, z + 0.12], [-0.7, 0, 0]),
    ]),
  ];
}

const buildTail = () => [
  tube(0.06, 0.6, FUR, [0, BODY_UP + 0.2, -BODY_LONG / 2 - 0.42], [-1.15, 0, 0]),
  tube(0.062, 0.12, STRIPE, [0, BODY_UP + 0.33, -BODY_LONG / 2 - 0.69], [-1.15, 0, 0]),
  ball(0.07, STRIPE, [0, BODY_UP + 0.37, -BODY_LONG / 2 - 0.78]),
];

// swing: radians the paw is forward of the hip; z: of the hip
function buildLeg(side, z, swing) {
  const length = BODY_UP, hip = [side * 0.19, BODY_UP, z];
  const along = share => [hip[0], hip[1] - Math.cos(swing) * length * share, hip[2] + Math.sin(swing) * length * share];
  return [
    tube(0.09, length, FUR, along(0.5), [-swing, 0, 0]),
    tube(0.094, 0.07, STRIPE, along(0.55), [-swing, 0, 0]),
    ball(0.11, BELLY, along(0.96)),
  ];
}

// front, back: how far the two pairs of legs swing
function buildTiger(front, back) {
  return [
    ...buildTrunk(), ...buildHead(), ...buildTail(),
    ...[-1, 1].flatMap(side => [
      ...buildLeg(side, BODY_LONG / 2 - 0.08, front),
      ...buildLeg(side, -BODY_LONG / 2 + 0.08, back),
    ]),
  ];
}

const isLeaping = ({ phase }) => phase === 'leap' || phase === 'pounce';

function create() {
  const finish = { emissive: '#1c0d00' };
  const gathered = createPropPool(buildTiger(-0.45, 0.5), POOL, finish);
  const stretched = createPropPool(buildTiger(0.75, -0.7), POOL, finish);
  const leaping = createPropPool(buildTiger(1.25, -1.2), POOL, finish);
  const props = groupPools([gathered, stretched, leaping]);

  function prowl(thing) {
    const { pos, vel, yaw, age } = thing;
    const climb = Math.atan2(vel.y, Math.hypot(vel.x, vel.z));
    const pitch = -Math.min(STEEPEST, Math.max(-STEEPEST, climb));
    if (isLeaping(thing)) {
      leaping.place(pos.x, pos.y, pos.z, thing.phase === 'leap' ? pitch : 0, yaw);
      return;
    }
    const isGathered = Math.floor(age / STRIDE_TICKS) % 2 === 0;
    const pool = isGathered ? gathered : stretched;
    pool.place(pos.x, pos.y + (isGathered ? BOB : 0), pos.z, 0, yaw);
  }

  function show({ match }) {
    props.begin();
    match.things.filter(thing => thing.key === 'tiger').forEach(prowl);
    props.end();
  }
  return { object: props.object, show, dispose: props.dispose };
}

export const tigerLook = Object.freeze({
  sounds: Object.freeze({ leapt: 'bigwhoosh' }),
  pose: ({ stateTicks }) => (stateTicks < CALL_AT * 2
    ? { clip: 'throwForward', from: 0, to: CALL_AT * 4 }
    : { clip: 'flex', from: CALL_AT * 2, to: LAST_TICK }),
  create,
});

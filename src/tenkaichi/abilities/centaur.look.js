// CENTAUR CHARGE: gold rings as he changes, then a bay horse in place of his legs, his own body up
// from its withers, galloping with a black tail.

import * as THREE from 'three';
import { APPEAR_AT, REST_TICKS, STANCE_TICKS } from './centaur.rules.js';
import { createEllipsoid, createLimb, createPart, createPropPool, groupPools } from './shapes.look.js';
import { createStand, drawDust, measurePresence, measureStride, turnWithAnimal } from './stampede.look.js';

const COAT = '#8a5630', COAT_DARK = '#5a351b', HAIR = '#1f120a';
const TIMES = Object.freeze({ appearAt: APPEAR_AT, restTicks: REST_TICKS });
const LIFT = 0.45;                    // metres the body is raised, so that its waist sits on the withers
const TOP_SPEED = 0.36;               // metres a tick
const UPPER = 0.43, LOWER = 0.42;     // of a leg, in metres: from the hip to the knee and on to the ground
const HIP_HEIGHT = UPPER + LOWER;
// where each leg hangs from, and when in the gallop it swings
const LEGS = Object.freeze([
  { x: -0.2, z: -0.12, phase: 0 }, { x: 0.2, z: -0.12, phase: 0.8 },
  { x: -0.22, z: -1.15, phase: 2.2 }, { x: 0.22, z: -1.15, phase: 3 },
].map(Object.freeze));
const STRIDE_RATE = 0.55;             // radians of the gallop a tick
const SWING = 0.65, BEND = 1.1;       // radians a leg swings, and its knee folds
const BOB = 0.07;                     // metres the horse and rider rise with each stride
const RING = Object.freeze([1, 0.8, 0.15]), RING_DOTS = 14, RING_EVERY = 9;    // ticks between two rings
const POOL = 2;                       // one for each fighter

function buildTrunk() {
  return [
    createEllipsoid([0.31, 0.31, 0.7], COAT, [0, 0.9, -0.62]),
    createEllipsoid([0.3, 0.32, 0.28], COAT, [0, 0.93, -0.12]),
    createEllipsoid([0.34, 0.35, 0.36], COAT, [0, 0.93, -1.08]),
    // up to the rider's waist
    ...createLimb([0, 0.96, -0.06], [0, 1.25, 0], 0.26, 0.19, COAT),
    ...createLimb([0, 1.08, -1.4], [0, 0.98, -1.62], 0.045, 0.085, HAIR),
    ...createLimb([0, 0.98, -1.62], [0, 0.42, -1.76], 0.085, 0.015, HAIR),
  ];
}

// both hang from the origin
const buildThigh = () => createLimb([0, 0, 0], [0, -UPPER, 0], 0.12, 0.075, COAT);
const buildShin = () => [
  ...createLimb([0, 0, 0], [0, 0.08 - LOWER, 0], 0.07, 0.05, COAT_DARK),
  createPart(new THREE.CylinderGeometry(0.065, 0.085, 0.09, 12), HAIR, [0, 0.045 - LOWER, 0]),
];

function drawRings(glows, { pos, stateTicks }) {
  const share = stateTicks % RING_EVERY / RING_EVERY;
  for (let k = 0; k < RING_DOTS; k++) {
    const angle = k / RING_DOTS * Math.PI * 2;
    glows.add(pos.x + Math.sin(angle) * (0.4 + share), pos.y + 0.3 + share * 1.4, pos.z + Math.cos(angle) * (0.4 + share),
      RING, 0.22, 1 - share);
  }
}

function create() {
  const finish = { emissive: '#1c0f06', roughness: 0.75 };
  const trunks = createPropPool(buildTrunk(), POOL, finish);
  const thighs = createPropPool(buildThigh(), POOL * LEGS.length, finish);
  const shins = createPropPool(buildShin(), POOL * LEGS.length, finish);
  const props = groupPools([trunks, thighs, shins]);

  // the knee is where the thigh has swung it to; turned forwards is a negative pitch
  function stepLeg(place, { x, z, phase }, stride, turn) {
    const swing = SWING * stride * Math.sin(turn + phase);
    const fold = BEND * stride * Math.max(0, Math.cos(turn + phase));
    place(thighs, [x, HIP_HEIGHT, z], -swing);
    place(shins, [x, HIP_HEIGHT - UPPER * Math.cos(swing), z + UPPER * Math.sin(swing)], fold - swing);
  }

  function gallop(glows, caster) {
    const size = measurePresence(caster, TIMES);
    if (caster.stateTicks < STANCE_TICKS) drawRings(glows, caster);
    if (size === 0) return;
    const place = createStand(caster, size);
    const stride = measureStride(caster, TOP_SPEED), turn = caster.stateTicks * STRIDE_RATE;
    place(trunks, [0, BOB * stride * Math.abs(Math.sin(turn)), 0]);
    LEGS.forEach(leg => stepLeg(place, leg, stride, turn));
    if (stride > 0.5) drawDust(glows, caster, 1.4);
  }

  function show({ casters, glows }) {
    props.begin();
    casters.forEach(caster => gallop(glows, caster));
    props.end();
  }
  return { object: props.object, show, dispose: props.dispose };
}

function mount(fighter) {
  const size = measurePresence(fighter, TIMES);
  return { lift: LIFT * size, isLegless: size > 0 };
}

export const centaurLook = Object.freeze({
  sounds: Object.freeze({ arrived: 'tick', galloped: 'bigwhoosh', stomped: 'step' }),
  pose: () => ({ clip: 'flex', from: 0, to: STANCE_TICKS }),
  turn: fighter => turnWithAnimal(fighter, TIMES),
  mount,
  create,
});

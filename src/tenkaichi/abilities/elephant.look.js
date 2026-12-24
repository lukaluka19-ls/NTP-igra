// ELEPHANT RIDE: he points, and a grey elephant with a red and gold cloth comes up under him, its trunk
// raised to trumpet. He rides it astride its neck, ears flapping beside him, the ground thudding.

import * as THREE from 'three';
import { APPEAR_AT, REST_TICKS, STANCE_TICKS } from './elephant.rules.js';
import { createEllipsoid, createLimb, createPart, createPropPool, groupPools } from './shapes.look.js';
import { createStand, drawDust, measurePresence, measureStride, turnWithAnimal } from './stampede.look.js';

const SKIN = '#8f8a91', SKIN_DARK = '#77727a', EAR_INSIDE = '#c79a9e', TUSK = '#fbf6e6', EYE = '#151515';
const CLOTH = '#b71c1c', GOLD = '#ffc107';
const TIMES = Object.freeze({ appearAt: APPEAR_AT, restTicks: REST_TICKS });
const LIFT = 1.55;                    // metres the body is raised to sit on the neck
const TOP_SPEED = 0.28;               // metres a tick
const HIP_HEIGHT = 1.2;
const BACK = Object.freeze({ at: [0, 1.62, -0.85], radii: [0.76, 0.7, 1.08] });    // the barrel of the body
const LEGS = Object.freeze([
  { x: -0.42, z: -0.35, phase: Math.PI }, { x: 0.42, z: -0.35, phase: 0 },
  { x: -0.42, z: -1.45, phase: 1.6 }, { x: 0.42, z: -1.45, phase: 4.7 },
].map(Object.freeze));
const EAR_AT = Object.freeze([0.3, 2.05, 0.6]), TRUNK_AT = Object.freeze([0, 1.85, 1.15]);
const STRIDE_RATE = 0.32;             // radians of the walk a tick
const SWING = 0.42;                   // radians a leg swings
const BOB = 0.06;
const RAISED = -1.75, TRUNK_SWING = 0.18;    // radians the trunk is turned up, and sways as it runs
const FLAP = 0.3;                     // radians
const POOL = 2;

const cone = (radius, height, colour, at, turn) => createPart(new THREE.ConeGeometry(radius, height, 8), colour, at, turn);

// a cap over the barrel, edged in gold with tassels
function buildCloth() {
  const DOWN = 1.05;    // radians from the top to its edge
  const [x, y, z] = BACK.radii.map(radius => radius * 1.03);    // just clear of the skin
  const cap = new THREE.SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, DOWN).scale(x, y, z);
  const rim = new THREE.TorusGeometry(Math.sin(DOWN), 0.05, 6, 48).rotateX(Math.PI / 2)
    .translate(0, Math.cos(DOWN), 0).scale(x, y, z);
  const tassels = Array.from({ length: 16 }, (_, i) => {
    const angle = i / 16 * Math.PI * 2;
    return createPart(new THREE.SphereGeometry(0.055, 8, 6), GOLD, [
      BACK.at[0] + Math.sin(angle) * Math.sin(DOWN) * x * 1.02,
      BACK.at[1] + Math.cos(DOWN) * y - 0.09,
      BACK.at[2] + Math.cos(angle) * Math.sin(DOWN) * z * 1.02,
    ]);
  });
  return [createPart(cap, CLOTH, BACK.at), createPart(rim, GOLD, BACK.at), ...tassels];
}

function buildBody() {
  const mirrored = [-1, 1].flatMap(side => [
    createEllipsoid([0.2, 0.2, 0.22], SKIN, [side * 0.17, 2.34, 0.82]),
    createPart(new THREE.SphereGeometry(0.05, 10, 8), EYE, [side * 0.37, 2.08, 1.13]),
    ...createLimb([side * 0.22, 1.65, 1.1], [side * 0.3, 1.33, 1.55], 0.075, 0.05, TUSK),
    ...createLimb([side * 0.3, 1.33, 1.55], [side * 0.3, 1.42, 1.95], 0.05, 0.012, TUSK),
  ]);
  return [
    createEllipsoid(BACK.radii, SKIN, BACK.at),
    ...createLimb([0, 1.7, -0.35], [0, 1.88, 0.6], 0.56, 0.45, SKIN),
    createEllipsoid([0.48, 0.54, 0.46], SKIN, [0, 1.98, 0.8]),
    ...createLimb([0, 1.95, -1.87], [0, 1.1, -2.07], 0.06, 0.03, SKIN_DARK),
    cone(0.09, 0.3, SKIN_DARK, [0, 0.98, -2.09], [Math.PI, 0, 0]),
    ...mirrored,
    ...buildCloth(),
  ];
}

// hangs from the origin, curling forwards at its end
function buildTrunk() {
  const points = [[0, 0, 0], [0, -0.48, 0.28], [0, -0.98, 0.3], [0, -1.36, 0.42], [0, -1.42, 0.68]];
  const radii = [0.22, 0.16, 0.12, 0.09, 0.075];
  return points.slice(1).flatMap((point, i) => createLimb(points[i], point, radii[i], radii[i + 1], SKIN));
}

// hangs from the origin, its foot on the ground
function buildLeg() {
  return [
    ...createLimb([0, 0, 0], [0, 0.22 - HIP_HEIGHT, 0], 0.27, 0.19, SKIN_DARK),
    createPart(new THREE.CylinderGeometry(0.2, 0.23, 0.24, 14), SKIN_DARK, [0, 0.12 - HIP_HEIGHT, 0]),
    ...[-0.11, 0, 0.11].map(x =>
      createPart(new THREE.SphereGeometry(0.055, 8, 6), TUSK, [x, 0.06 - HIP_HEIGHT, 0.21 - Math.abs(x) / 3])),
  ];
}

// one ear, spreading out and back from the origin; side: -1 or 1
const buildEar = side => [
  createEllipsoid([0.32, 0.55, 0.045], SKIN_DARK, [side * 0.27, -0.06, 0]),
  createEllipsoid([0.22, 0.42, 0.012], EAR_INSIDE, [side * 0.27, -0.06, 0.045]),
];

function create() {
  const finish = { emissive: '#141216', roughness: 0.85 };
  const bodies = createPropPool(buildBody(), POOL, finish);
  const trunks = createPropPool(buildTrunk(), POOL, finish);
  const legs = createPropPool(buildLeg(), POOL * LEGS.length, finish);
  const ears = [-1, 1].map(side => ({ side, pool: createPropPool(buildEar(side), POOL, finish) }));
  const props = groupPools([bodies, trunks, legs, ...ears.map(ear => ear.pool)]);

  function carry(glows, caster) {
    const size = measurePresence(caster, TIMES);
    if (size === 0) return;
    const place = createStand(caster, size);
    const stride = measureStride(caster, TOP_SPEED), turn = caster.stateTicks * STRIDE_RATE;
    const bob = BOB * stride * Math.abs(Math.sin(turn));
    const isTrumpeting = caster.stateTicks < STANCE_TICKS;
    place(bodies, [0, bob, 0]);
    place(trunks, [TRUNK_AT[0], TRUNK_AT[1] + bob, TRUNK_AT[2]], isTrumpeting ? RAISED : TRUNK_SWING * stride * Math.sin(turn));
    ears.forEach(({ side, pool }) =>
      place(pool, [side * EAR_AT[0], EAR_AT[1] + bob, EAR_AT[2]], FLAP * stride * Math.sin(turn)));
    LEGS.forEach(({ x, z, phase }) => place(legs, [x, HIP_HEIGHT, z], SWING * stride * Math.sin(turn + phase)));
    if (stride > 0.5) drawDust(glows, caster, 2.2);
  }

  function show({ casters, glows }) {
    props.begin();
    casters.forEach(caster => carry(glows, caster));
    props.end();
  }
  return { object: props.object, show, dispose: props.dispose };
}

function mount(fighter) {
  return { lift: LIFT * measurePresence(fighter, TIMES), isLegless: false };
}

function pose({ stateTicks }) {
  if (stateTicks < APPEAR_AT) return { clip: 'throwForward', from: 0, to: APPEAR_AT * 2 };
  return { clip: 'ride' };
}

export const elephantLook = Object.freeze({
  sounds: Object.freeze({ arrived: 'blast', stomped: 'thud' }),
  pose,
  turn: fighter => turnWithAnimal(fighter, TIMES),
  mount,
  create,
});

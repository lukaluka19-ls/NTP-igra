// The foosball trap: a ring where it was left, faint while it arms and flashing once it is live, and
// the table footballer on his rod who pops up through it.

import * as THREE from 'three';
import { ARM_TICKS, LAST_TICK, MAX_TRAPS, PLANT_AT, SPRING_TICKS, TRAP_RADIUS } from './foosball.rules.js';
import { createPart, createPropPool } from './shapes.look.js';

const YELLOW = '#ffcc00', ORANGE = '#ff3d00';
const STEEL = '#d5dade', SHIRT = '#d32f2f', SHORTS = '#222222', SKIN = '#f2c9a0', STRIPE = '#ffffff', EYE = '#111111';
const RING = TRAP_RADIUS + 0.4;    // metres: about how near its middle it goes off
const LIFT = 0.06;                 // metres above the spot, so that the ground does not hide it
const FLASH_TICKS = 12;            // of each colour
const POOL = MAX_TRAPS * 2 + 2;    // of both fighters, and one of each on his way down
const HEIGHT = 1.75;               // metres of the figure and his rod
const DOWN_FROM = 12;              // ticks sprung: from here he sinks again

const box = (width, height, depth) => new THREE.BoxGeometry(width, height, depth);

function buildRing() {
  const hoop = radius => createPart(new THREE.TorusGeometry(radius, 0.05, 6, 36), STRIPE, [0, 0, 0], [Math.PI / 2, 0, 0]);
  return [hoop(RING), hoop(RING * 0.55)];
}

// feet at 0, facing +z
function buildFootballer() {
  return [
    createPart(new THREE.CylinderGeometry(0.06, 0.06, 0.75, 8), STEEL, [0, 0.36, 0]),
    createPart(box(0.42, 0.34, 0.3), SHORTS, [0, 0.78, 0]),
    createPart(box(0.62, 0.55, 0.36), SHIRT, [0, 1.22, 0]),
    createPart(box(0.64, 0.1, 0.38), STRIPE, [0, 1.22, 0]),
    createPart(new THREE.SphereGeometry(0.2, 14, 10), SKIN, [0, 1.68, 0]),
    ...[-0.08, 0.08].map(x => createPart(box(0.05, 0.05, 0.03), EYE, [x, 1.72, 0.19])),
  ];
}

// lit from within by its own colour, so that it reads in shadow too
const createRings = colour => createPropPool(buildRing(), POOL, { color: colour, emissive: colour, emissiveIntensity: 0.5 });

function create() {
  const arming = createPropPool(buildRing(), POOL, { color: YELLOW, transparent: true, opacity: 0.45, depthWrite: false });
  const live = [createRings(YELLOW), createRings(ORANGE)];
  const men = createPropPool(buildFootballer(), POOL);
  const pools = [arming, ...live, men];
  const object = new THREE.Group();
  object.add(...pools.map(pool => pool.object));

  function markSpot({ pos, age }, still) {
    const flash = still ? 0 : Math.floor(age / FLASH_TICKS) % live.length;
    const ring = age < ARM_TICKS ? arming : live[flash];
    ring.place(pos.x, pos.y + LIFT, pos.z);
  }

  // all the way up on the tick it hits
  function popUp({ pos, yaw, sprung }) {
    const share = sprung < DOWN_FROM ? 1 : 1 - (sprung - DOWN_FROM) / (SPRING_TICKS - DOWN_FROM);
    men.place(pos.x, pos.y - (1 - share) * HEIGHT, pos.z, 0, yaw + Math.PI);
  }

  function show({ match, still }) {
    pools.forEach(pool => pool.begin());
    const traps = match.things.filter(thing => thing.key === 'foosball');
    traps.forEach(trap => (trap.sprung ? popUp(trap) : markSpot(trap, still)));
    pools.forEach(pool => pool.end());
  }

  function dispose() {
    object.removeFromParent();
    pools.forEach(pool => pool.dispose());
  }
  return { object, show, dispose };
}

export const foosballLook = Object.freeze({
  sounds: Object.freeze({ trapSet: 'tick', trapSprung: 'kickball' }),
  pose: ({ stateTicks }) => (stateTicks < PLANT_AT
    ? { clip: 'grab', from: 0, to: PLANT_AT }
    : { clip: 'flex', from: PLANT_AT, to: LAST_TICK }),
  create,
});

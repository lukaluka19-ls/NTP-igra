// HUMAN FOOSBALL: a flashing ring where the rod will come down, the table's rod dropping through it, and
// the one caught going head over heels on it.

import * as THREE from 'three';
import { DROP_AT, FALL_TICKS, FLING_AT, RAISED, TURN_TICKS } from './skewer.rules.js';
import { createPart, createPropPool, groupPools } from './shapes.look.js';

const STEEL = '#d5dade', GRIP = '#212121', RED = '#ff3d00', YELLOW = '#ffcc00';
const LENGTH = 9, GRIP_LENGTH = 1.2, GRIP_UP = 3.4;    // metres
const RING = 1;                  // metres: about how near the spot a body is caught from
const LIFT = 0.06;               // metres above the spot, so that the ground does not hide the ring
const FLASH_TICKS = 8;           // of each colour
const HIPS = 1;                  // metres above the feet, where the rod goes through
const FALL_FROM = 10;            // metres it comes down
const LINGER = 4;                // ticks it stays where it caught nothing
const POOL = 2;                  // one for each fighter

const cylinder = (radius, length, colour, up) =>
  createPart(new THREE.CylinderGeometry(radius, radius, length, 12), colour, [0, up, 0]);

// its tip at 0
const buildRod = () => [
  cylinder(0.08, LENGTH, STEEL, LENGTH / 2),
  cylinder(0.14, GRIP_LENGTH, GRIP, GRIP_UP),
  createPart(new THREE.SphereGeometry(0.16, 12, 10), GRIP),
];

const buildRing = () => [RING, RING * 0.55].map(radius =>
  createPart(new THREE.TorusGeometry(radius, 0.06, 6, 36), '#ffffff', [0, 0, 0], [Math.PI / 2, 0, 0]));

const createRings = colour => createPropPool(buildRing(), POOL, { color: colour, emissive: colour, emissiveIntensity: 0.6 });

function create() {
  const rods = createPropPool(buildRod(), POOL, { metalness: 0.5, roughness: 0.3 });
  const rings = [createRings(RED), createRings(YELLOW)];
  const props = groupPools([rods, ...rings]);

  function drawRod({ ability: { spot, isCaught }, stateTicks }) {
    const isUp = isCaught ? stateTicks <= FLING_AT : stateTicks <= DROP_AT + LINGER;
    const fallen = (stateTicks - DROP_AT + FALL_TICKS) / FALL_TICKS;
    if (!isUp || fallen <= 0) return;
    const drop = FALL_FROM * (1 - Math.min(1, fallen));
    rods.place(spot.x, spot.y + RAISED + HIPS - 0.4 + drop, spot.z);
  }

  // steady for one who asks for reduced motion
  function markSpot({ ability: { spot }, stateTicks }, still) {
    if (stateTicks >= DROP_AT) return;
    const flash = still ? 0 : Math.floor(stateTicks / FLASH_TICKS) % rings.length;
    rings[flash].place(spot.x, spot.y + LIFT, spot.z);
  }

  function show({ casters, still }) {
    props.begin();
    casters.filter(({ ability }) => ability.spot).forEach(caster => {
      markSpot(caster, still);
      drawRod(caster);
    });
    props.end();
  }
  return { object: props.object, show, dispose: props.dispose };
}

const pose = ({ stateTicks }) => (stateTicks < DROP_AT
  ? { clip: 'grab', from: 0, to: DROP_AT }
  : { clip: 'cast', from: DROP_AT - TURN_TICKS, to: DROP_AT + TURN_TICKS });

// round and round on the rod
const carried = ({ stateTicks }) => ({ yaw: 0, pitch: (stateTicks - DROP_AT) / TURN_TICKS % 1 * Math.PI * 2 });

export const skewerLook = Object.freeze({
  sounds: Object.freeze({ rodDown: 'clank', rodSpun: 'whoosh' }),
  pose,
  carried,
  create,
});

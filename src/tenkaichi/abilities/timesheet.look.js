// TIMESHEET PENALTIES: a 5000 dinar bill as tall as a door, held up while the fine is typed out, then
// flying flat and fluttering.

import * as THREE from 'three';
import { aheadOf } from '../sim/body.js';
import { createEllipsoid, createPart, createPropPool } from './shapes.look.js';
import { FIRE_AT, LAST_TICK } from './timesheet.rules.js';

const PAPER = '#e9e0f0', EDGE = '#5b3d7a', PORTRAIT = '#6d4f8c', INK = '#3f2160';
const WIDE = 1.5, TALL = 0.75, THICK = 0.03;                  // metres
const HELD = Object.freeze({ ahead: 0.5, height: 1.45 });    // metres from the feet
const HELD_SIZE = 0.6;
const FLUTTER = 0.22, FLUTTER_PACE = 0.35;                   // radians, radians a tick
const POOL = 6;

// the seven strokes of a digit, as [x, y, wide, tall] in shares of its own width and height
const STROKES = Object.freeze({
  a: [0, 1, 1, 0], b: [0.5, 0.5, 0, 1], c: [0.5, -0.5, 0, 1], d: [0, -1, 1, 0],
  e: [-0.5, -0.5, 0, 1], f: [-0.5, 0.5, 0, 1], g: [0, 0, 1, 0],
});
const DIGITS = Object.freeze({ 5: 'afgcd', 0: 'abcdef' });
const DIGIT = Object.freeze({ wide: 0.13, tall: 0.22, stroke: 0.035, apart: 0.19 });

const box = (width, height, depth) => new THREE.BoxGeometry(width, height, depth);

function buildStroke(name, at, face) {
  const [x, y, wide, tall] = STROKES[name];
  const solid = box(wide * DIGIT.wide + DIGIT.stroke, tall * DIGIT.tall / 2 + DIGIT.stroke, THICK);
  return createPart(solid, INK, [(at + x * DIGIT.wide) * face, y * DIGIT.tall / 2, face * THICK]);
}

// 5000, to be read from the side `face` points to: 1 for +z, -1 for -z
function buildSum(face) {
  return [...'5000'].flatMap((digit, i) =>
    [...DIGITS[digit]].map(name => buildStroke(name, -0.5 + i * DIGIT.apart, face)));
}

const buildPortrait = face => [
  createEllipsoid([0.12, 0.17, THICK], PORTRAIT, [0.5 * face, -0.08, face * THICK / 2]),
  createEllipsoid([0.07, 0.08, THICK], PORTRAIT, [0.5 * face, 0.13, face * THICK / 2]),
];

// across x, a face to either side
function buildBill() {
  return [
    createPart(box(WIDE, TALL, THICK), PAPER),
    createPart(box(WIDE + 0.08, 0.06, THICK * 1.5), EDGE, [0, TALL / 2, 0]),
    createPart(box(WIDE + 0.08, 0.06, THICK * 1.5), EDGE, [0, -TALL / 2, 0]),
    createPart(box(0.06, TALL, THICK * 1.5), EDGE, [WIDE / 2, 0, 0]),
    createPart(box(0.06, TALL, THICK * 1.5), EDGE, [-WIDE / 2, 0, 0]),
    ...[1, -1].flatMap(face => [...buildSum(face), ...buildPortrait(face)]),
  ];
}

function create() {
  const bills = createPropPool(buildBill(), POOL, { emissive: PAPER, emissiveIntensity: 0.15 });

  function hold({ pos, yaw, stateTicks }) {
    if (stateTicks >= FIRE_AT) return;
    const ahead = aheadOf(yaw);
    bills.place(pos.x + ahead.x * HELD.ahead, pos.y + HELD.height, pos.z + ahead.z * HELD.ahead, 0, yaw, 0, HELD_SIZE);
  }

  const fly = ({ pos, vel, age }) =>
    bills.place(pos.x, pos.y, pos.z, 0, Math.atan2(vel.x, vel.z), Math.sin(age * FLUTTER_PACE) * FLUTTER);

  function show({ match, casters }) {
    bills.begin();
    casters.forEach(hold);
    match.shots.filter(shot => shot.name === 'bill').forEach(fly);
    bills.end();
  }
  return { object: bills.object, show, dispose: bills.dispose };
}

export const timesheetLook = Object.freeze({
  shapes: Object.freeze(['bill']),
  sounds: Object.freeze({ typed: 'type' }),
  pose: ({ stateTicks }) => (stateTicks < FIRE_AT / 2
    ? { clip: 'grab', from: 0, to: FIRE_AT }
    : { clip: 'throwForward', from: FIRE_AT / 2, to: LAST_TICK + FIRE_AT / 2 }),
  create,
});

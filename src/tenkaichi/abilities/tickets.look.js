// The tickets: white cards with a blue band, fanned in the hand until each is thrown, then
// fluttering the way they go.

import * as THREE from 'three';
import { aheadOf, rightOf } from '../sim/body.js';
import { createPart, createPropPool, placeAlong } from './shapes.look.js';
import { LAST_TICK, THROWS_AT } from './tickets.rules.js';

const PAPER = '#ffffff', BAND = '#0078d4', INK = '#5a6270';
const WIDTH = 0.6, LENGTH = 0.4;                 // metres
const FLUTTER = 0.5, FLUTTER_RATE = 0.35;        // radians each way, and a tick
const HELD = Object.freeze({ ahead: 0.45, right: 0.3, height: 1.55, apart: 0.14 });
const WIND = 8;                                  // ticks of the clip's span before and after a throw
const POOL = 26;                                 // of both fighters' in the air and in hand, from wall to wall

const box = (width, height, depth) => new THREE.BoxGeometry(width, height, depth);

// lying flat, its far edge the way it flies; the print is on both sides
function buildTicket() {
  const printed = side => [
    createPart(box(WIDTH, 0.006, 0.09), BAND, [0, side * 0.012, LENGTH * 0.36]),
    ...[0.02, -0.06, -0.14].map((z, i) => createPart(box(WIDTH * (0.75 - i * 0.14), 0.006, 0.03), INK,
      [-WIDTH * i * 0.07, side * 0.012, z])),
  ];
  return [createPart(box(WIDTH, 0.018, LENGTH), PAPER), ...printed(1), ...printed(-1)];
}

function create() {
  const tickets = createPropPool(buildTicket(), POOL, { emissive: '#333333' });

  function hold({ pos, yaw, stateTicks }) {
    const ahead = aheadOf(yaw), right = rightOf(yaw);
    const left = THROWS_AT.filter(frame => frame > stateTicks).length;
    for (let i = 0; i < left; i++) {
      tickets.place(pos.x + ahead.x * HELD.ahead + right.x * HELD.right, pos.y + HELD.height + i * HELD.apart,
        pos.z + ahead.z * HELD.ahead + right.z * HELD.right, -1.1 + i * 0.2, yaw, (i - 1) * 0.3);
    }
  }

  const fly = shot => placeAlong(tickets, shot, Math.sin(shot.age * FLUTTER_RATE) * FLUTTER);

  function show({ match, casters }) {
    tickets.begin();
    casters.forEach(hold);
    match.shots.filter(shot => shot.name === 'ticket').forEach(fly);
    tickets.end();
  }
  return { object: tickets.object, show, dispose: tickets.dispose };
}

// the arm winds up and lets go once for each, and finishes the last one
function poseThrow({ stateTicks }) {
  const next = THROWS_AT.find(frame => stateTicks < frame + 2) ?? THROWS_AT.at(-1);
  const to = next === THROWS_AT.at(-1) ? LAST_TICK : next + WIND;
  return { clip: 'throwForward', from: next - WIND, to };
}

export const ticketsLook = Object.freeze({
  shapes: Object.freeze(['ticket']),
  pose: poseThrow,
  create,
});

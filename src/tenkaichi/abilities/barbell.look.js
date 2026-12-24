// The 200 KG whirlwind: a loaded barbell held out in front of a body that spins round and round,
// with the wind of it circling him.

import * as THREE from 'three';
import { aheadOf } from '../sim/body.js';
import { REACH } from './barbell.rules.js';
import { createPart, createPropPool } from './shapes.look.js';

const STEEL = '#c6ccd4', IRON = '#1b1b20', RIM = '#b71c1c';
const SPAN = 2.3;                    // metres from end to end
const PLATE = 0.36, SMALL_PLATE = 0.28;
const HELD = Object.freeze({ ahead: 0.55, height: 1.15 });    // metres from the feet
const TURN_TICKS = 15;               // for one round, so that the spin ends facing the way it began
const WIND = Object.freeze([0.75, 0.85, 1]);
const WIND_HEIGHTS = Object.freeze([0.5, 1.1, 1.7]), WIND_DOTS = 6;
const WIND_RATE = 0.4, DOT_APART = 0.22;    // radians a tick, and between two dots

const spinOf = ({ stateTicks }) => stateTicks / TURN_TICKS * Math.PI * 2;

const rod = (radius, length, colour, x) =>
  createPart(new THREE.CylinderGeometry(radius, radius, length, 16), colour, [x, 0, 0], [0, 0, Math.PI / 2]);

// lying along x
function buildBarbell() {
  return [
    rod(0.035, SPAN, STEEL, 0),
    ...[-1, 1].flatMap(side => [
      rod(PLATE, 0.11, IRON, side * (SPAN / 2 - 0.24)),
      rod(PLATE * 0.4, 0.115, RIM, side * (SPAN / 2 - 0.24)),
      rod(SMALL_PLATE, 0.09, IRON, side * (SPAN / 2 - 0.12)),
      rod(0.07, 0.06, STEEL, side * (SPAN / 2 - 0.04)),
    ]),
  ];
}

function drawWind(glows, { pos, stateTicks }) {
  WIND_HEIGHTS.forEach((height, ring) => {
    for (let k = 0; k < WIND_DOTS; k++) {
      const angle = stateTicks * WIND_RATE + ring * 2.1 - k * DOT_APART, left = 1 - k / WIND_DOTS;
      glows.add(pos.x + Math.sin(angle) * REACH, pos.y + height, pos.z + Math.cos(angle) * REACH, WIND, 0.3 * left, 0.6 * left);
    }
  });
}

function create() {
  const barbells = createPropPool(buildBarbell(), 2, { metalness: 0.5, roughness: 0.4 });

  function hold(glows, caster) {
    const { pos, yaw } = caster;
    const turned = yaw + spinOf(caster), ahead = aheadOf(turned);
    barbells.place(pos.x + ahead.x * HELD.ahead, pos.y + HELD.height, pos.z + ahead.z * HELD.ahead, 0, turned);
    drawWind(glows, caster);
  }

  function show({ casters, glows }) {
    barbells.begin();
    casters.forEach(caster => hold(glows, caster));
    barbells.end();
  }
  return { object: barbells.object, show, dispose: barbells.dispose };
}

export const barbellLook = Object.freeze({
  sounds: Object.freeze({ swung: 'whoosh' }),
  pose: () => ({ clip: 'grab' }),
  turn: fighter => ({ yaw: spinOf(fighter), pitch: 0 }),
  create,
});

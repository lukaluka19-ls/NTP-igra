// The barrel, tipped up at the mouth while it lasts, and the red glow of what it does.

import * as THREE from 'three';
import { aheadOf } from '../sim/body.js';
import { GULPED_AT, LAST_TICK } from './beer.rules.js';
import { createPart, createPropPool } from './shapes.look.js';

const WOOD = '#8a5524', HOOP = '#3a3a40';
const AHEAD = 0.42, HEIGHT = 1.62;    // metres from the feet, where the mouth is
const TIPPED = -2;                    // radians: the open end down towards the mouth
const HALF = 0.27, BELLY = 0.23, END = 0.18;

// wider in the middle than at the ends
function buildBarrel() {
  const outline = [[0, -HALF], [END, -HALF], [BELLY, 0], [END, HALF], [0, HALF]];
  const staves = new THREE.LatheGeometry(outline.map(([x, y]) => new THREE.Vector2(x, y)), 14);
  const hoop = height => createPart(new THREE.TorusGeometry(0.205, 0.018, 6, 18), HOOP, [0, height, 0], [Math.PI / 2, 0, 0]);
  return [createPart(staves, WOOD), hoop(-0.16), hoop(0.16)];
}

// one for each fighter's mouth; drink(fighter) tips one there, between begin() and end()
export function createBarrels() {
  const barrels = createPropPool(buildBarrel(), 2);

  function drink({ pos, yaw }) {
    const ahead = aheadOf(yaw);
    barrels.place(pos.x + ahead.x * AHEAD, pos.y + HEIGHT, pos.z + ahead.z * AHEAD, TIPPED, yaw);
  }
  return { ...barrels, drink };
}

function create() {
  const barrels = createBarrels();

  function show({ casters }) {
    barrels.begin();
    casters.filter(caster => caster.stateTicks < GULPED_AT).forEach(barrels.drink);
    barrels.end();
  }
  return { object: barrels.object, show, dispose: barrels.dispose };
}

export const beerLook = Object.freeze({
  sounds: Object.freeze({ began: 'glug', powerUp: 'burp' }),
  glow: Object.freeze([1, 0.24, 0.05]),
  label: 'Beer power',
  pose: ({ stateTicks }) => (stateTicks < GULPED_AT
    ? { clip: 'drink', from: 0, to: GULPED_AT }
    : { clip: 'flex', from: GULPED_AT, to: LAST_TICK }),
  create,
});

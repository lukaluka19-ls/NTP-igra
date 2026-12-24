// The tokens: a tumbling cloud of little orange blocks, which gathers at the hands before it leaves.
// Whoever it burns gives off orange embers.

import * as THREE from 'three';
import { aheadOf } from '../sim/body.js';
import { createRandom } from '../sim/random.js';
import { createPart, createPropPool } from './shapes.look.js';
import { LAST_TICK, THROW_AT } from './tokens.rules.js';

const ORANGE = '#e8875b', PALE = '#ffffff';
const TOKENS = 18, SPREAD = 0.65, SIDE = 0.17;    // blocks, metres round the middle, metres across
const SPIN = 0.19;                                // radians a tick
const EMBER = Object.freeze([1, 0.45, 0.15]);
const GATHER = Object.freeze({ ahead: 0.7, height: 1.35, metres: 1.3 });
const POOL = 12;                                  // of both fighters' in the air, from wall to wall

function buildCloud() {
  const random = createRandom(5);
  const scatter = () => (random() * 2 - 1) * SPREAD;
  return Array.from({ length: TOKENS }, (_, i) => createPart(new THREE.BoxGeometry(SIDE, SIDE, SIDE * 0.5),
    i % 4 ? ORANGE : PALE, [scatter(), scatter(), scatter()], [random() * 3, random() * 3, random() * 3]));
}

function drawGathering(glows, { pos, yaw, stateTicks }) {
  if (stateTicks >= THROW_AT) return;
  const ahead = aheadOf(yaw), share = stateTicks / THROW_AT;
  glows.add(pos.x + ahead.x * GATHER.ahead, pos.y + GATHER.height, pos.z + ahead.z * GATHER.ahead,
    EMBER, GATHER.metres * share, 0.9);
}

function create() {
  const clouds = createPropPool(buildCloud(), POOL, { emissive: ORANGE, emissiveIntensity: 0.45 });
  const tumble = ({ pos, age }) => clouds.place(pos.x, pos.y, pos.z, age * SPIN, age * SPIN * 0.7);

  function show({ match, casters, glows }) {
    clouds.begin();
    match.shots.filter(shot => shot.name === 'swarm').forEach(tumble);
    casters.forEach(caster => drawGathering(glows, caster));
    clouds.end();
  }
  return { object: clouds.object, show, dispose: clouds.dispose };
}

export const tokensLook = Object.freeze({
  shapes: Object.freeze(['swarm']),
  sounds: Object.freeze({ began: 'swarm' }),
  burnColour: EMBER,
  label: 'Burning',
  pose: () => ({ clip: 'cast', from: 0, to: LAST_TICK }),
  create,
});

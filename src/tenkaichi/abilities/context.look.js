// CONTEXT WINDOW: an orange cube closing in from all sides onto the outline of where it will shut.
// Shut on somebody, its edges grow thick, its walls fill in and tokens rain inside.

import * as THREE from 'three';
import { createRandom } from '../sim/random.js';
import { HALF_SIDE, SHUT_AT } from './context.rules.js';
import { createPart, createPropPool, groupPools } from './shapes.look.js';

const ORANGE = '#d97757', TOKEN = '#e8875b', PALE = '#ffffff';
const OPEN_SIZE = 2.2;                  // times the shut cube, as it appears
const THIN = 0.03, THICK = 0.07;        // of the edges, in half sides
const CHIPS = 40, LAYERS = 2;
const CHIP = Object.freeze([0.1, 0.045, 0.012]);    // in half sides
const FALL = 1 / 36;                    // of a layer's way, each tick
const POOL = 2;                         // one for each fighter

// the twelve edges of a cube that reaches 1 from its middle
function buildFrame(thickness) {
  const long = 2 + thickness;
  const bar = (size, at) => createPart(new THREE.BoxGeometry(...size), ORANGE, at);
  return [[-1, -1], [-1, 1], [1, -1], [1, 1]].flatMap(([a, b]) => [
    bar([long, thickness, thickness], [0, a, b]),
    bar([thickness, long, thickness], [a, 0, b]),
    bar([thickness, thickness, long], [a, b, 0]),
  ]);
}

const buildWalls = () => [createPart(new THREE.BoxGeometry(2, 2, 2), ORANGE)];

// tokens scattered over the cube's floor plan and half its height
function buildLayer() {
  const random = createRandom(11);
  const across = () => (random() * 2 - 1) * 0.85;
  return Array.from({ length: CHIPS }, (_, i) => createPart(new THREE.BoxGeometry(...CHIP), i % 4 ? TOKEN : PALE,
    [across(), random() - 0.5, across()], [0, random() * Math.PI, (random() - 0.5) * 0.6]));
}

const lit = strength => ({ emissive: ORANGE, emissiveIntensity: strength });
const seeThrough = opacity => ({ transparent: true, opacity, depthWrite: false });

// see-through things cast no shadow
function createPanes(parts, finish) {
  const panes = createPropPool(parts, POOL, finish);
  panes.object.children.forEach(mesh => { mesh.castShadow = false; });
  return panes;
}

function create() {
  const closing = createPropPool(buildFrame(THIN), POOL, lit(0.5));
  const shut = createPropPool(buildFrame(THICK), POOL, lit(0.8));
  const marks = createPanes(buildFrame(THIN), { ...seeThrough(0.35), ...lit(0.3) });
  const walls = createPanes(buildWalls(), { ...seeThrough(0.12), ...lit(0.4), side: THREE.DoubleSide });
  const rain = createPropPool(buildLayer(), POOL * LAYERS, { emissive: TOKEN, emissiveIntensity: 0.45 });
  const props = groupPools([closing, shut, marks, walls, rain]);
  const place = (pool, { x, y, z }, size) => pool.place(x, y, z, 0, 0, 0, size);

  // each layer falls through the upper to the lower half, the two half a way apart
  function pour({ pos, age }) {
    for (let layer = 0; layer < LAYERS; layer++) {
      const share = (age * FALL + layer / LAYERS) % 1;
      rain.place(pos.x, pos.y + (0.5 - share) * HALF_SIDE, pos.z, 0, layer * Math.PI / 2, 0, HALF_SIDE);
    }
  }

  function close({ pos, age }) {
    const open = Math.max(0, 1 - age / SHUT_AT);
    place(closing, pos, HALF_SIDE * (1 + (OPEN_SIZE - 1) * open));
    place(marks, pos, HALF_SIDE);
  }

  function lock(cube) {
    place(shut, cube.pos, HALF_SIDE);
    place(walls, cube.pos, HALF_SIDE);
    pour(cube);
  }

  function show({ match }) {
    props.begin();
    match.things.filter(thing => thing.key === 'context').forEach(cube => (cube.isCaught ? lock(cube) : close(cube)));
    props.end();
  }
  return { object: props.object, show, dispose: props.dispose };
}

export const contextLook = Object.freeze({
  sounds: Object.freeze({ windowShut: 'clank', windowMissed: 'tick', tokensRained: 'swarm' }),
  pose: () => ({ clip: 'cast', from: 0, to: SHUT_AT }),
  create,
});

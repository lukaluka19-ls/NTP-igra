// BEER FLOOD: the barrel while it is drunk, then beer filling the arena, foam riding on it, bubbles
// round whoever is in it and, with the camera under the surface, everything seen through amber.

import * as THREE from 'three';
import { createRandom } from '../sim/random.js';
import { createBarrels } from './beer.look.js';
import { POUR_AT, LAST_TICK, measureLevel } from './flood.rules.js';
import { MOST_ON_A_SIDE, createPart, createPropPool, groupPools } from './shapes.look.js';

const BEER = '#e29a17', FOAM = '#fff3d6';
const BUBBLE = Object.freeze([1, 0.82, 0.4]);
const REACH = 300;                  // metres from the middle that the surface covers, out into the hills
const POOL = 2;                     // one for each of two; a pool of props makes room for whole sides by itself
const PATCHES = 70, PATCH_REACH = 55;
const CLUMPS = 6, PATCH_SPREAD = 1.6;    // blobs to a patch, metres it spreads over
const BOB = 0.05, BOB_HEIGHT = 0.12;    // radians a tick, metres
const BUBBLES = 10;
const VEIL_RADIUS = 0.5;            // metres round the eye, beyond the near plane

// a ragged patch of froth: small flat blobs crowded round a spot
function buildPatch(random) {
  const distance = Math.sqrt(random()) * PATCH_REACH, angle = random() * Math.PI * 2;
  const x = Math.cos(angle) * distance, z = Math.sin(angle) * distance;
  return Array.from({ length: CLUMPS }, () => {
    const size = 0.15 + random() * 0.5;
    const blob = new THREE.SphereGeometry(1, 9, 5).scale(size, size * 0.25, size);
    return createPart(blob, FOAM, [x + (random() - 0.5) * PATCH_SPREAD, 0, z + (random() - 0.5) * PATCH_SPREAD]);
  });
}

// the patches scattered over the fighting ground, all one mesh
function buildFoam() {
  const random = createRandom(23);
  return Array.from({ length: PATCHES }, () => buildPatch(random)).flat();
}

function createSurface() {
  const geometry = new THREE.CircleGeometry(REACH, 64).rotateX(-Math.PI / 2);
  const material = new THREE.MeshStandardMaterial({
    color: BEER, emissive: BEER, emissiveIntensity: 0.25, roughness: 0.25,
    transparent: true, opacity: 0.66, depthWrite: false, side: THREE.DoubleSide,
  });
  const object = new THREE.Group();
  const meshes = Array.from({ length: POOL * MOST_ON_A_SIDE }, () => new THREE.Mesh(geometry, material));
  object.add(...meshes);

  // levels: the height of each surface there is
  function show(levels) {
    meshes.forEach((mesh, i) => {
      mesh.visible = i < levels.length;
      mesh.position.y = levels[i] ?? 0;
    });
  }
  function dispose() {
    object.removeFromParent();
    geometry.dispose();
    material.dispose();
  }
  return { object, show, dispose };
}

// a tint over all that is seen from below the surface
function createVeil() {
  const geometry = new THREE.SphereGeometry(VEIL_RADIUS, 16, 10);
  const material = new THREE.MeshBasicMaterial({
    color: BEER, transparent: true, opacity: 0.3, depthTest: false, depthWrite: false, side: THREE.BackSide,
  });
  const object = new THREE.Mesh(geometry, material);
  object.renderOrder = 10;
  object.visible = false;

  function show(eye, level) {
    object.visible = eye.y < level;
    object.position.copy(eye);
  }
  function dispose() {
    object.removeFromParent();
    geometry.dispose();
    material.dispose();
  }
  return { object, show, dispose };
}

function bubble(glows, { pos }, time) {
  for (let k = 0; k < BUBBLES; k++) {
    const rise = (time * 1.4 + k * 31) % 100 / 100, angle = k * 2.4;
    glows.add(pos.x + Math.cos(angle) * 0.5, pos.y + rise * 2.4, pos.z + Math.sin(angle) * 0.5, BUBBLE, 0.2 - rise * 0.1, 1 - rise);
  }
}

function create() {
  const surface = createSurface(), veil = createVeil(), barrels = createBarrels();
  const foam = createPropPool(buildFoam(), POOL, { emissive: FOAM, emissiveIntensity: 0.2 });
  foam.object.children.forEach(mesh => { mesh.castShadow = false; });
  const floating = groupPools([foam]);
  const object = new THREE.Group();
  object.add(surface.object, veil.object, barrels.object, floating.object);

  function ride(level, i, time) {
    // each surface has its froth turned its own way
    foam.place(0, level + Math.sin(time * BOB + i) * BOB_HEIGHT * 0.5, 0, 0, i * 2);
  }

  function show({ match, casters, glows, camera, time }) {
    const levels = match.things.filter(thing => thing.key === 'flood').map(beer => measureLevel(beer.age));
    surface.show(levels);
    veil.show(camera.position, Math.max(0, ...levels));
    floating.begin();
    levels.forEach((level, i) => ride(level, i, time));
    floating.end();
    barrels.begin();
    casters.filter(caster => caster.stateTicks < POUR_AT).forEach(barrels.drink);
    barrels.end();
    match.fighters.filter(fighter => fighter.wading).forEach(fighter => bubble(glows, fighter, time));
  }

  function dispose() {
    object.removeFromParent();
    [surface, veil, barrels, floating].forEach(owned => owned.dispose());
  }
  return { object, show, dispose };
}

export const floodLook = Object.freeze({
  sounds: Object.freeze({ began: 'glug', poured: 'burp' }),
  // what the HUD says of one who is in it: slowed by it, or wading faster
  wading: Object.freeze({ slowed: 'In the beer', sped: 'Wading fast' }),
  pose: ({ stateTicks }) => (stateTicks < POUR_AT
    ? { clip: 'drink', from: 0, to: POUR_AT }
    : { clip: 'flex', from: POUR_AT, to: LAST_TICK }),
  create,
});

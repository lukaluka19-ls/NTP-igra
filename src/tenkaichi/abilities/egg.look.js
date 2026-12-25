// The egg: held up, then tumbling through the air, with the thrower's head picture on a flat card in
// front of it, which stays upright and turned to the camera.

import * as THREE from 'three';
import { aheadOf } from '../sim/body.js';
import { createCardTexture } from '../view/fighter/mask.js';
import { THROW_AT } from './egg.rules.js';
import { MOST_ON_A_SIDE, createPart, createPropPool } from './shapes.look.js';

const SHELL = '#f6e7c8';
const RADIUS = 0.42, TALL = 1.3;                 // metres, and how much taller than wide
const FACE_HEIGHT = 0.66;                        // metres
const PROUD = RADIUS * TALL + 0.05;              // metres the face is out from the egg's middle, however it tumbles
const TUMBLE = 0.17;                             // radians a tick
const HELD = Object.freeze({ ahead: 0.35, height: 2.1 });    // metres from the feet
const POOL = 12;                                 // of both fighters' in the air and in hand, from wall to wall

function buildEgg() {
  return [createPart(new THREE.SphereGeometry(RADIUS, 20, 16).scale(1, TALL, 1), SHELL)];
}

// flat cards with the picture, as many as there can be eggs
function createFaces(picture) {
  const texture = createCardTexture(picture);
  const material = new THREE.SpriteMaterial({ map: texture, alphaTest: 0.5, toneMapped: false });
  const object = new THREE.Group();
  const cards = Array.from({ length: POOL * MOST_ON_A_SIDE }, () => {
    const card = new THREE.Sprite(material);
    card.scale.set(FACE_HEIGHT * texture.image.width / texture.image.height, FACE_HEIGHT, 1);
    card.visible = false;
    card.renderOrder = 1;    // over the glows, which would wash the face out
    return card;
  });
  object.add(...cards);
  const towardsEye = new THREE.Vector3();
  let used = 0;

  function begin() { used = 0; }

  function place(at, eye) {
    if (used === cards.length) return;
    towardsEye.copy(eye).sub(at).setLength(PROUD);
    cards[used].position.copy(at).add(towardsEye);
    used++;
  }

  function end() {
    cards.forEach((card, i) => { card.visible = i < used; });
  }

  function dispose() {
    object.removeFromParent();
    material.dispose();
    texture.dispose();
  }
  return { object, begin, place, end, dispose };
}

function listEggs(match, casters) {
  const held = casters.filter(caster => caster.stateTicks < THROW_AT).map(({ pos, yaw }) => {
    const ahead = aheadOf(yaw);
    return { x: pos.x + ahead.x * HELD.ahead, y: pos.y + HELD.height, z: pos.z + ahead.z * HELD.ahead, age: 0, yaw };
  });
  const flying = match.shots.filter(shot => shot.name === 'egg')
    .map(({ pos, vel, age }) => ({ ...pos, age, yaw: Math.atan2(vel.x, vel.z) }));
  return [...held, ...flying];
}

function create({ portrait }) {
  const eggs = createPropPool(buildEgg(), POOL, { roughness: 0.35 });
  const faces = portrait ? createFaces(portrait) : null;
  const object = new THREE.Group();
  object.add(eggs.object, ...(faces ? [faces.object] : []));
  const spot = new THREE.Vector3();

  function show({ match, casters, camera }) {
    eggs.begin();
    faces?.begin();
    for (const { x, y, z, age, yaw } of listEggs(match, casters)) {
      eggs.place(x, y, z, age * TUMBLE, yaw);
      faces?.place(spot.set(x, y, z), camera.position);
    }
    eggs.end();
    faces?.end();
  }

  function dispose() {
    object.removeFromParent();
    eggs.dispose();
    faces?.dispose();
  }
  return { object, show, dispose };
}

export const eggLook = Object.freeze({
  shapes: Object.freeze(['egg']),
  sounds: Object.freeze({ began: 'lock' }),
  pose: () => ({ clip: 'throwForward', from: 0, to: THROW_AT * 2 }),
  create,
});

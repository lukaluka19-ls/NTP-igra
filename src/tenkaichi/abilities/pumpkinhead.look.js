// PUMPKIN HEAD: a carved pumpkin, heaved up by the caster, dropping out of the sky with a ring under it
// that shows where it will land, and sitting on the head it met for as long as their controls are swapped.

import * as THREE from 'three';
import { buildPumpkin } from './pumpkin.look.js';
import { DROP_AT, LAST_TICK } from './pumpkinhead.rules.js';
import { createPart, createPropPool, groupPools } from './shapes.look.js';

const FLAME = '#ffe14d', RING = '#ff9800';
const SIZE = 1.5;              // times the pumpkin of the signature
const HELD_HEIGHT = 2.4;       // metres above the feet
const ON_HEAD = 0.5;           // metres above the head's bone
const TUMBLE = 0.1;            // radians a tick
const RING_RADIUS = 0.9, PULSE = 0.3;    // metres, radians a tick
const POOL = 6;                // of both fighters': in hand, falling and on a head

// two eyes and a jagged grin, on the side facing +z
function buildFace() {
  const carve = (radius, height, at, turn) => createPart(new THREE.ConeGeometry(radius, height, 3), FLAME, at, turn);
  return [
    ...[-1, 1].map(side => carve(0.075, 0.11, [side * 0.12, 0.08, 0.32])),
    ...[-2, -1, 0, 1, 2].map(tooth => carve(0.05, 0.1, [tooth * 0.075, -0.12 + 0.012 * tooth * tooth, 0.33], [tooth % 2 ? 0 : Math.PI, 0, 0])),
  ];
}

const buildRing = () => [createPart(new THREE.TorusGeometry(RING_RADIUS, 0.07, 6, 32), RING, [0, 0, 0], [Math.PI / 2, 0, 0])];

function create() {
  const pumpkins = createPropPool([...buildPumpkin(), ...buildFace()], POOL, { emissive: '#331400' });
  const rings = createPropPool(buildRing(), POOL, { emissive: RING, emissiveIntensity: 0.8 });
  const props = groupPools([pumpkins, rings]);

  function heave({ pos, yaw, stateTicks }) {
    if (stateTicks < DROP_AT) pumpkins.place(pos.x, pos.y + HELD_HEIGHT, pos.z, 0, yaw, 0, SIZE);
  }

  // turned to the caster, from whom its blow comes, so that they see its face
  function drop({ pos, floor, from, age }, time) {
    pumpkins.place(pos.x, pos.y, pos.z, 0, from.yaw + Math.PI + Math.sin(age * TUMBLE), 0, SIZE);
    rings.place(pos.x, floor + 0.05, pos.z, 0, 0, 0, 1 + 0.15 * Math.sin(time * PULSE));
  }

  function show({ match, casters, heads, time }) {
    props.begin();
    casters.forEach(heave);
    match.things.filter(thing => thing.key === 'pumpkinhead').forEach(thing => drop(thing, time));
    match.fighters.forEach(({ reversed, reversedKey, yaw, boost }, i) => {
      if (reversed === 0 || reversedKey !== 'pumpkinhead') return;
      const size = boost?.size ?? 1;
      pumpkins.place(heads[i].x, heads[i].y + ON_HEAD * size, heads[i].z, 0, yaw, 0, SIZE * size);
    });
    props.end();
  }
  return { object: props.object, show, dispose: props.dispose };
}

export const pumpkinheadLook = Object.freeze({
  sounds: Object.freeze({ began: 'lock', dropped: 'whoosh', splatted: 'crash' }),
  pose: () => ({ clip: 'throwOver', from: 0, to: LAST_TICK }),
  create,
});

// The psychic wave: purple rings that fly, and a purple crown of them over the head of whoever it has
// dazed.

import * as THREE from 'three';
import { LAST_TICK, THROW_AT } from './psychic.rules.js';
import { createPart, createPropPool, groupPools, placeAlong } from './shapes.look.js';

const VIOLET = '#b46bff', LILAC = '#e1bee7';
const WAVE = Object.freeze([0.45, 0.2, 1]);
const ABOVE_HEAD = 0.36;           // metres over the head's bone
const CROWN_SPIN = 0.1, PULSE = 0.35;    // radians a tick
const FOCUS_RISE = 1.75;           // metres above the feet, where it is gathered
const WAVES = 12;                  // of both fighters' in the air, from wall to wall

const ring = (radius, thickness, colour, at, turn) => createPart(new THREE.TorusGeometry(radius, thickness, 6, 28), colour, at, turn);

// flies towards +z, the rings across the way
const buildWave = () => [
  ring(0.6, 0.05, VIOLET, [0, 0, 0]), ring(0.42, 0.04, LILAC, [0, 0, -0.25]), ring(0.24, 0.04, VIOLET, [0, 0, -0.5]),
];

const buildCrown = () => [
  ring(0.34, 0.03, VIOLET, [0, 0, 0], [Math.PI / 2 + 0.25, 0, 0]), ring(0.24, 0.02, LILAC, [0, 0.08, 0], [Math.PI / 2 - 0.25, 0, 0]),
];

// one that the wave has dazed, not another move nor a broken guard
const isDazed = ({ state, dazeHits, dazeKey }) => state === 'dazed' && dazeHits > 0 && dazeKey === 'psychic';

const createLit = (parts, count) => createPropPool(parts, count, { emissive: VIOLET, emissiveIntensity: 0.7 });

function create() {
  const waves = createLit(buildWave(), WAVES), crowns = createLit(buildCrown(), 2);
  const props = groupPools([waves, crowns]);

  function focus(glows, { pos, stateTicks }) {
    if (stateTicks >= THROW_AT) return;
    const metres = 0.4 + 0.5 * stateTicks / THROW_AT + 0.15 * Math.sin(stateTicks * PULSE);
    glows.add(pos.x, pos.y + FOCUS_RISE, pos.z, WAVE, metres, 0.8);
  }

  function show({ match, casters, heads, glows, time }) {
    props.begin();
    casters.forEach(caster => focus(glows, caster));
    match.shots.filter(shot => shot.name === 'psychic').forEach(shot => placeAlong(waves, shot));
    match.fighters.forEach((fighter, i) => {
      if (isDazed(fighter)) crowns.place(heads[i].x, heads[i].y + ABOVE_HEAD, heads[i].z, 0, time * CROWN_SPIN);
    });
    props.end();
  }
  return { object: props.object, show, dispose: props.dispose };
}

export const psychicLook = Object.freeze({
  shapes: Object.freeze(['psychic']),
  sounds: Object.freeze({ began: 'tick' }),
  pose: () => ({ clip: 'cast', from: 0, to: LAST_TICK }),
  create,
});

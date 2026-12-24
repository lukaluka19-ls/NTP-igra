// The glue: the big tube with its nozzle under his nose and the fumes going up it.

import * as THREE from 'three';
import { aheadOf, rightOf } from '../sim/body.js';
import { LAST_TICK, SNORT_AT } from './sniff.rules.js';
import { createPart, createPropPool } from './shapes.look.js';

const TUBE = '#f5f5f0', BAND = '#ff8f00', NOZZLE = '#c62828', CRIMP = '#b9b9b0';
// metres from the head; out to the side, so that the one who holds it sees it past his own head
const HELD = Object.freeze({ ahead: 0.34, right: 0.3, below: 0.2 });
const NOSE = Object.freeze({ ahead: 0.18, right: 0.02, below: 0.02 });
const TILT = -0.6, LEAN_IN = 0.9;                            // radians: the nozzle up and back, and in to the nose
const SCALE = 1.5;
const FUMES = Object.freeze([1, 0.96, 0.8]), PUFFS = 5;
const PUFF_RATE = 0.06;                                      // of the way, a tick

// its nozzle at +y
function buildTube() {
  const cylinder = (top, bottom, height, colour, y) =>
    createPart(new THREE.CylinderGeometry(top, bottom, height, 12), colour, [0, y, 0]);
  const parts = [
    cylinder(0.075, 0.075, 0.32, TUBE, 0),
    cylinder(0.078, 0.078, 0.11, BAND, -0.01),
    cylinder(0.03, 0.075, 0.06, TUBE, 0.19),
    cylinder(0.012, 0.028, 0.08, NOZZLE, 0.26),
    createPart(new THREE.BoxGeometry(0.16, 0.035, 0.025), CRIMP, [0, -0.175, 0]),
  ];
  return parts.map(part => part.scale(SCALE, SCALE, SCALE));
}

// a spot so far ahead of the head, to its right and below it
function placeByHead(head, yaw, { ahead, right, below }) {
  const forwards = aheadOf(yaw), sideways = rightOf(yaw);
  return {
    x: head.x + forwards.x * ahead + sideways.x * right,
    y: head.y - below,
    z: head.z + forwards.z * ahead + sideways.z * right,
  };
}

function create() {
  const tubes = createPropPool(buildTube(), 2);

  function drawFumes(glows, head, { yaw, stateTicks }) {
    const from = placeByHead(head, yaw, HELD), to = placeByHead(head, yaw, NOSE);
    for (let i = 0; i < PUFFS; i++) {
      const along = (stateTicks * PUFF_RATE + i / PUFFS) % 1;
      const at = axis => from[axis] + (to[axis] - from[axis]) * along;
      glows.add(at('x'), at('y') + 0.1, at('z'), FUMES, 0.12 + along * 0.1, 0.8);
    }
  }

  function sniff(glows, head, caster) {
    if (caster.stateTicks >= SNORT_AT) return;
    const { x, y, z } = placeByHead(head, caster.yaw, HELD);
    tubes.place(x, y, z, TILT, caster.yaw, -LEAN_IN);
    drawFumes(glows, head, caster);
  }

  function show({ match, casters, heads, glows }) {
    tubes.begin();
    casters.forEach(caster => sniff(glows, heads[match.fighters.indexOf(caster)], caster));
    tubes.end();
  }
  return { object: tubes.object, show, dispose: tubes.dispose };
}

export const sniffLook = Object.freeze({
  sounds: Object.freeze({ sniffed: 'tick', powerUp: 'bigwhoosh' }),
  glow: Object.freeze([1, 0.9, 0.5]),
  label: 'Glue rush',
  pose: ({ stateTicks }) => (stateTicks < SNORT_AT
    ? { clip: 'drink', from: 0, to: SNORT_AT }
    : { clip: 'flex', from: SNORT_AT, to: LAST_TICK }),
  create,
});

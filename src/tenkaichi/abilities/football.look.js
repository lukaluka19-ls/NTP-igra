// The football: at the feet until it is kicked, then rolling over and over wherever it goes.

import * as THREE from 'three';
import { placeBall } from '../sim/ball.js';
import { findShot } from '../sim/shots.js';
import { KICK_AT, LAST_TICK } from './football.rules.js';
import { createPart, createPropPool } from './shapes.look.js';

const LEATHER = '#f2f2f2', PATCH = '#1c1c1c';
const PATCH_SIZE = 0.34;    // of the ball's radius
const ROLL = 0.22;          // radians a tick
const POOL = 4;             // one of each fighter's in play, and one of each at their feet

// white with a black five-sided patch over each corner of a twelve-cornered solid
export function buildBall(radius) {
  const corners = new THREE.IcosahedronGeometry(1, 0).attributes.position;
  const seen = new Map();
  for (let i = 0; i < corners.count; i++) {
    const corner = new THREE.Vector3().fromBufferAttribute(corners, i).normalize();
    seen.set(corner.toArray().map(n => n.toFixed(3)).join(), corner);
  }
  const facing = new THREE.Vector3(0, 0, 1);
  const patches = [...seen.values()].map(corner => {
    const patch = new THREE.CircleGeometry(radius * PATCH_SIZE, 5);
    patch.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(facing, corner));
    return createPart(patch, PATCH, corner.clone().multiplyScalar(radius * 1.02).toArray());
  });
  return [createPart(new THREE.SphereGeometry(radius, 20, 14), LEATHER), ...patches];
}

function create() {
  const ball = findShot('football');
  const balls = createPropPool(buildBall(ball.radius), POOL, { roughness: 0.4 });

  function rest(caster) {
    if (caster.stateTicks >= KICK_AT) return;
    const { x, y, z } = placeBall(caster, ball);
    balls.place(x, y, z, 0, caster.yaw);
  }

  const roll = ({ pos, vel, age }) => balls.place(pos.x, pos.y, pos.z, age * ROLL, Math.atan2(vel.x, vel.z));

  function show({ match, casters }) {
    balls.begin();
    casters.forEach(rest);
    match.shots.filter(shot => shot.name === 'football').forEach(roll);
    balls.end();
  }
  return { object: balls.object, show, dispose: balls.dispose };
}

export const footballLook = Object.freeze({
  shapes: Object.freeze(['football']),
  pose: () => ({ clip: 'kick', from: 1, to: LAST_TICK }),
  create,
});

// The camera behind and above your fighter, locked on to the opponent. It swings round
// smoothly, moves back as far as it must to keep both in frame, and never goes underground.

import * as THREE from 'three';

const STANDING_HEIGHT = 1.85, ANCHOR_HEIGHT = 1.2;       // metres above a fighter's feet
const NEAREST = 4.5, FARTHEST = 200, STEP_BACK = 1.3, REFINEMENTS = 8;
const LIFT = 0.7, LIFT_PER_METRE = 0.12, SHOULDER = 1;   // above and to the right of the line back
const PITCH_SHARE = 0.8, STEEPEST = 0.95;                // of the way the camera tips towards the opponent
const SWING = 0.15, CLOSE_IN = 0.08;                     // shares of the way covered each tick
const GROUND_CLEARANCE = 0.5;
const AIM_MARGIN = 0.85, FRAME_MARGIN = 0.92;            // shares of the half picture

const shareAfter = (perTick, ticks) => 1 - (1 - perTick) ** ticks;
const turnBetween = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const raise = ({ x, y, z }, height) => new THREE.Vector3(x, y + height, z);

// yaw 0 faces +z and pitch is positive upwards
function pointAlong(yaw, pitch) {
  const flat = Math.cos(pitch);
  return new THREE.Vector3(Math.sin(yaw) * flat, Math.sin(pitch), Math.cos(yaw) * flat);
}

function measurePitch(from, to) {
  const flat = Math.hypot(to.x - from.x, to.z - from.z);
  return Math.atan2(to.y - from.y, flat);
}

// as near to `wanted` as it can be while everything from `lowest` to `highest` stays within `half`
function aimWithin(wanted, lowest, highest, half) {
  if (highest - lowest > 2 * half) return (lowest + highest) / 2;
  return THREE.MathUtils.clamp(wanted, highest - half, lowest + half);
}

// floorAt(x, z): the height of the ground there
export function createChaseCamera(camera, floorAt = () => 0) {
  let rig = null;     // yaw and pitch of the line back from the fighter, and how far along it

  function placeEye(anchor, { yaw, pitch }, distance) {
    const right = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw));
    const eye = anchor.clone().addScaledVector(pointAlong(yaw, pitch), -distance).addScaledVector(right, SHOULDER);
    eye.y += LIFT + LIFT_PER_METRE * distance;
    eye.y = Math.max(eye.y, floorAt(eye.x, eye.z) + GROUND_CLEARANCE);
    return eye;
  }

  // looks at the target as squarely as keeping every point in the picture allows
  function aimAt(target, points, yaw) {
    const halfHeight = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * AIM_MARGIN;
    const eye = camera.position;
    const measureYaw = point => turnBetween(yaw, Math.atan2(point.x - eye.x, point.z - eye.z));
    const yaws = points.map(measureYaw), pitches = points.map(point => measurePitch(eye, point));
    const turn = aimWithin(measureYaw(target), Math.min(...yaws), Math.max(...yaws), Math.atan(halfHeight * camera.aspect));
    const tip = aimWithin(measurePitch(eye, target), Math.min(...pitches), Math.max(...pitches), Math.atan(halfHeight));
    camera.lookAt(eye.clone().add(pointAlong(yaw + turn, tip)));
    camera.updateMatrixWorld();
  }

  function isInFrame(point) {
    const seen = point.clone().applyMatrix4(camera.matrixWorldInverse);
    if (seen.z > -camera.near) return false;
    seen.applyMatrix4(camera.projectionMatrix);
    return Math.abs(seen.x) <= FRAME_MARGIN && Math.abs(seen.y) <= FRAME_MARGIN;
  }

  function frame(anchor, swing, distance, target, points) {
    camera.position.copy(placeEye(anchor, swing, distance));
    aimAt(target, points, swing.yaw);
    return points.every(isInFrame);
  }

  // the nearest distance that frames everything: backed off in big steps, then narrowed down,
  // so the camera glides rather than hops as the fighters draw apart
  function measureDistance(anchor, swing, target, points) {
    const isFar = distance => frame(anchor, swing, distance, target, points);
    let short = NEAREST, far = NEAREST;
    while (far < FARTHEST && !isFar(far)) {
      short = far;
      far *= STEP_BACK;
    }
    for (let i = 0; i < REFINEMENTS; i++) {
      const middle = (short + far) / 2;
      if (isFar(middle)) far = middle;
      else short = middle;
    }
    return far;
  }

  function swingTowards(yaw, pitch, share) {
    if (!rig) return { yaw, pitch };
    return { yaw: rig.yaw + turnBetween(rig.yaw, yaw) * share, pitch: rig.pitch + (pitch - rig.pitch) * share };
  }

  // me, them: sim fighters. still: the player asked for reduced motion, so nothing lags or swings.
  function follow(me, them, ticks, still) {
    const anchor = raise(me.pos, ANCHOR_HEIGHT), target = raise(them.pos, ANCHOR_HEIGHT);
    const points = [me, them].flatMap(({ pos }) => [raise(pos, 0), raise(pos, STANDING_HEIGHT)]);
    const tipped = THREE.MathUtils.clamp(measurePitch(anchor, target) * PITCH_SHARE, -STEEPEST, STEEPEST);
    const swing = swingTowards(me.yaw, tipped, still ? 1 : shareAfter(SWING, ticks));
    const needed = measureDistance(anchor, swing, target, points);
    // backs off at once, so nobody leaves the picture, but closes in gently
    const isClosingIn = !still && rig && needed < rig.distance;
    const distance = isClosingIn ? rig.distance + (needed - rig.distance) * shareAfter(CLOSE_IN, ticks) : needed;
    frame(anchor, swing, distance, target, points);
    rig = { ...swing, distance };
  }
  return { follow };
}

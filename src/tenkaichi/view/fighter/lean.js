// How far a body in the air tips into its movement: forwards or back and to the side, from its
// speed against the way it faces. Rising and diving do not tip it.

import * as THREE from 'three';
import { localizeVelocity } from '../../sim/movement.js';
import { DASH_SPEED, FLY_SPEED } from '../../sim/tuning.js';

const FLY_LEAN = THREE.MathUtils.degToRad(20), DASH_LEAN = THREE.MathUtils.degToRad(50);
const EASING = 9;    // per second: how quickly the body follows
const UPRIGHT = Object.freeze({ pitch: 0, roll: 0 });

function measureAngle(speed) {
  if (speed <= FLY_SPEED) return FLY_LEAN * speed / FLY_SPEED;
  const dashing = Math.min(1, (speed - FLY_SPEED) / (DASH_SPEED - FLY_SPEED));
  return THREE.MathUtils.lerp(FLY_LEAN, DASH_LEAN, dashing);
}

// pitch is positive forwards, roll is positive towards the fighter's right
function aimLean(fighter) {
  if (fighter.pos.y <= 0) return UPRIGHT;
  const { ahead, right } = localizeVelocity({ vel: fighter.vel, heading: fighter.yaw });
  const speed = Math.hypot(ahead, right);
  if (speed === 0) return UPRIGHT;
  const angle = measureAngle(speed);
  return { pitch: angle * ahead / speed, roll: angle * right / speed };
}

export function createLean() {
  let pitch = 0, roll = 0;
  // isLeaning: false eases the body upright, whatever its speed. tip: forwards on top of that, as a
  // move asks
  return function easeLean(fighter, seconds, isLeaning = true, tip = 0) {
    const wanted = isLeaning ? aimLean(fighter) : UPRIGHT;
    pitch = THREE.MathUtils.damp(pitch, wanted.pitch + tip, EASING, seconds);
    roll = THREE.MathUtils.damp(roll, wanted.roll, EASING, seconds);
    return { pitch, roll };
  };
}

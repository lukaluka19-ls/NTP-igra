// The one sun of an arena. Its shadow box is small, so shadows stay sharp, and it moves with
// whatever the scene follows.

import * as THREE from 'three';

export const SHADOW_BOX = 24;                  // metres across
export const SHADOW_MAP = 1024;                // texels across
const DISTANCE = 50, DEPTH = 100;

const NOON = Object.freeze({ color: '#fff1dc', intensity: 2.6 });

// toSun: unit vector from the ground to the sun
export function createSun(toSun, { color, intensity } = NOON) {
  const light = new THREE.DirectionalLight(color, intensity);
  light.castShadow = true;
  light.shadow.mapSize.set(SHADOW_MAP, SHADOW_MAP);
  light.shadow.bias = -0.0004;
  light.shadow.normalBias = 0.04;
  const half = SHADOW_BOX / 2;
  Object.assign(light.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: DEPTH });

  // the sideways and upward directions of the shadow map, as its camera sees them
  const across = new THREE.Vector3(0, 1, 0).cross(toSun).normalize();
  const upward = toSun.clone().cross(across);
  const centre = new THREE.Vector3();

  function snap(length) {
    const texel = SHADOW_BOX / light.shadow.mapSize.x;
    return Math.round(length / texel) * texel;
  }

  function resizeShadow(size) {
    if (light.shadow.mapSize.x === size) return;
    light.shadow.mapSize.set(size, size);
    light.shadow.map?.dispose();
    light.shadow.map = null;          // made again at the new size with the next frame
  }

  // moving by whole texels keeps shadow edges from shimmering
  function follow(point) {
    centre.copy(across).multiplyScalar(snap(point.dot(across)))
      .addScaledVector(upward, snap(point.dot(upward)))
      .addScaledVector(toSun, point.dot(toSun));
    light.target.position.copy(centre);
    light.position.copy(centre).addScaledVector(toSun, DISTANCE);
  }
  follow(new THREE.Vector3());
  return { light, follow, resizeShadow };
}

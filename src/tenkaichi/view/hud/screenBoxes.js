// Where on the picture a fighter is, for what is laid over the fight and must not cover them.
// screen: the size of the picture, { width, height }, y downwards.

import * as THREE from 'three';

const HEIGHT = 1.95, HALF_WIDTH = 0.65;    // metres of a standing body, with room for its arms
const MOUNT_HALF_WIDTH = 1.6;              // and of an animal under one who rides
const HEAD_REACH = 0.3;                    // metres about the head, which a leaning body puts to one side

// { x, y } on the picture, or null for a point behind the camera
export function locatePoint(point, camera, { width, height }) {
  const seen = new THREE.Vector3().copy(point).applyMatrix4(camera.matrixWorldInverse);
  if (seen.z > -camera.near) return null;
  seen.applyMatrix4(camera.projectionMatrix);
  return { x: (seen.x + 1) * width / 2, y: (1 - seen.y) * height / 2 };
}

function listOutline({ x, y, z }, head, camera, { lift, size }) {
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const around = (middle, reach) => [-reach, reach].map(aside => middle.clone().addScaledVector(right, aside));
  const feet = new THREE.Vector3(x, y, z), top = new THREE.Vector3(x, y + lift + HEIGHT * size, z);
  const half = (lift > 0 ? MOUNT_HALF_WIDTH : HALF_WIDTH) * size;
  return [...around(feet, half), ...around(top, half), ...around(head, HEAD_REACH * size)];
}

// { left, top, right, bottom } about the fighter, or null when none of them is before the camera.
// head: where their head bone is; lift: metres one who rides is drawn above their feet
export function boxFighter({ pos, boost }, head, camera, screen, lift = 0) {
  const outline = listOutline(pos, head, camera, { lift, size: boost?.size ?? 1 });
  const points = outline.map(point => locatePoint(point, camera, screen)).filter(Boolean);
  if (points.length === 0) return null;
  const xs = points.map(point => point.x), ys = points.map(point => point.y);
  return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
}

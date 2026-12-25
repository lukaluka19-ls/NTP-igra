// A soft dark patch on the ground under a fighter in the air, so the height can be read.
// The sun's shadow lands off to one side and only near the sun's focus.

import * as THREE from 'three';
import { paintSoftDot } from '../effects/softDot.js';

const METRES = 1.6, LIFT = 0.03;
const DARKNESS = 0.6, FADE_HEIGHT = 25, GROW_HEIGHT = 20;

export function createBlobShadow() {
  const texture = paintSoftDot(0);
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(METRES, METRES).rotateX(-Math.PI / 2), material);

  // pos: the feet of the fighter; the ground under the fighting circle is at height 0
  function follow(pos) {
    mesh.visible = pos.y > 0;
    mesh.position.set(pos.x, LIFT, pos.z);
    mesh.scale.setScalar(1 + pos.y / GROW_HEIGHT);
    // fades in over the first metre, then thins with height
    material.opacity = DARKNESS * Math.min(1, pos.y) / (1 + pos.y / FADE_HEIGHT);
  }

  function dispose() {
    mesh.geometry.dispose();
    material.dispose();
    texture.dispose();
  }
  return { mesh, follow, dispose };
}

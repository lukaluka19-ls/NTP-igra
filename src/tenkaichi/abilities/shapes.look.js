// What the looks build their props from: plain solids in one colour each, joined into one mesh so
// that a prop costs one draw call.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function paint(geometry, colour) {
  const count = geometry.attributes.position.count;
  const { r, g, b } = new THREE.Color(colour);
  const colours = Float32Array.from({ length: count * 3 }, (_, i) => [r, g, b][i % 3]);
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  return geometry;
}

// a solid, turned by [x, y, z] radians and then moved to [x, y, z] metres
export function createPart(solid, colour, at = [0, 0, 0], turn = [0, 0, 0]) {
  solid.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)));
  solid.translate(...at);
  return paint(solid, colour);
}

// a ball of these radii along x, y and z
export function createEllipsoid([x, y, z], colour, at, turn) {
  return createPart(new THREE.SphereGeometry(1, 20, 14).scale(x, y, z), colour, at, turn);
}

// a round bar from one spot to another, as thick at each end as asked, with rounded ends
export function createLimb(from, to, radiusFrom, radiusTo, colour) {
  const start = new THREE.Vector3(...from), end = new THREE.Vector3(...to);
  const way = new THREE.Vector3().subVectors(end, start);
  const bar = new THREE.CylinderGeometry(radiusTo, radiusFrom, way.length(), 14, 1, true);
  bar.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()));
  const middle = start.clone().add(end).multiplyScalar(0.5);
  return [
    createPart(bar, colour, middle.toArray()),
    createPart(new THREE.SphereGeometry(radiusFrom, 14, 8), colour, from),
    createPart(new THREE.SphereGeometry(radiusTo, 14, 8), colour, to),
  ];
}

// puts a copy at a thing that flies, its +z the way it goes
export function placeAlong(pool, { pos, vel }, roll = 0) {
  const pitch = -Math.atan2(vel.y, Math.hypot(vel.x, vel.z));
  pool.place(pos.x, pos.y, pos.z, pitch, Math.atan2(vel.x, vel.z), roll);
}

// several pools shown and freed as one: { object, begin, end, dispose }
export function groupPools(pools) {
  const object = new THREE.Group();
  object.add(...pools.map(pool => pool.object));
  return {
    object,
    begin: () => pools.forEach(pool => pool.begin()),
    end: () => pools.forEach(pool => pool.end()),
    dispose() {
      object.removeFromParent();
      pools.forEach(pool => pool.dispose());
    },
  };
}

// copies of one prop, as many as `count`: begin(), place(position, rotation, size) each one shown, end()
export function createPropPool(parts, count, finish = {}) {
  const geometry = mergeGeometries(parts);
  parts.forEach(part => part.dispose());
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, ...finish });
  const object = new THREE.Group();
  const meshes = Array.from({ length: count }, () => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.visible = false;
    mesh.rotation.order = 'YXZ';
    return mesh;
  });
  object.add(...meshes);
  let used = 0;

  function begin() { used = 0; }

  // left out when all are in use
  function place(x, y, z, pitch = 0, yaw = 0, roll = 0, size = 1) {
    if (used === meshes.length) return;
    meshes[used].position.set(x, y, z);
    meshes[used].rotation.set(pitch, yaw, roll);
    meshes[used].scale.setScalar(size);
    used++;
  }

  function end() {
    meshes.forEach((mesh, i) => { mesh.visible = i < used; });
  }

  function dispose() {
    object.removeFromParent();
    geometry.dispose();
    material.dispose();
  }
  return { object, begin, place, end, dispose };
}

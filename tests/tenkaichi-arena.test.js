import test from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import { buildRiver, RIVER_FILES } from '../src/tenkaichi/view/arenas/river.js';
import { createSun, SHADOW_BOX, SHADOW_MAP } from '../src/tenkaichi/view/arenas/sunlight.js';
import { ARENA_RADIUS } from '../src/tenkaichi/sim/tuning.js';

const files = Object.fromEntries(Object.keys(RIVER_FILES).map(name => [name, new THREE.Texture()]));
const { scene } = buildRiver(files);
scene.updateMatrixWorld();

const meshes = scene.children.filter(node => node.isMesh);
const ground = meshes.find(mesh => mesh.material.map === files.color && !mesh.isInstancedMesh);
const water = meshes.find(mesh => mesh.geometry.type === 'PlaneGeometry');
const scenery = meshes.filter(mesh => mesh !== ground && mesh !== water);

const countTriangles = ({ geometry, count = 1 }) => (geometry.index?.count ?? geometry.attributes.position.count) / 3 * count;

function listPlacements(mesh) {
  if (!mesh.isInstancedMesh) return [mesh.matrixWorld];
  return Array.from({ length: mesh.count }, (_, i) => {
    const placement = new THREE.Matrix4();
    mesh.getMatrixAt(i, placement);
    return placement.premultiply(mesh.matrixWorld);
  });
}

function measureNearest(mesh) {
  const corners = mesh.geometry.attributes.position, corner = new THREE.Vector3();
  let nearest = Infinity;
  for (const placement of listPlacements(mesh)) {
    for (let i = 0; i < corners.count; i++) {
      corner.fromBufferAttribute(corners, i).applyMatrix4(placement);
      nearest = Math.min(nearest, Math.hypot(corner.x, corner.z));
    }
  }
  return nearest;
}

test('the ground is flat at height 0 all over the fighting circle', () => {
  const down = new THREE.Vector3(0, -1, 0), ray = new THREE.Raycaster();
  for (let ring = 0; ring <= 12; ring++) {
    for (let spoke = 0; spoke < 24; spoke++) {
      const distance = ring / 12 * ARENA_RADIUS, angle = spoke / 24 * Math.PI * 2;
      ray.set(new THREE.Vector3(Math.cos(angle) * distance, 50, Math.sin(angle) * distance), down);
      const [hit] = ray.intersectObject(ground);
      assert.ok(Math.abs(hit.point.y) < 1e-6, `height ${hit.point.y} at ${distance} m`);
    }
  }
});

test('rocks and the splav stand outside the fighting circle', () => {
  assert.strictEqual(scenery.length, 2);
  for (const mesh of scenery) assert.ok(measureNearest(mesh) > ARENA_RADIUS);
});

test('the arena stays inside its drawing budget, shadows and sky included', () => {
  const casters = meshes.filter(mesh => mesh.castShadow);
  const triangles = [...meshes, ...casters].reduce((sum, mesh) => sum + countTriangles(mesh), 0);
  assert.ok(triangles < 100_000, `${triangles} triangles`);
  assert.ok(meshes.length + casters.length + 1 < 40);
});

test('the shadow box follows the focus in whole texels, so shadow edges do not shimmer', () => {
  const toSun = new THREE.Vector3(0.5, 0.7, -0.4).normalize();
  const { light, follow } = createSun(toSun);
  const texel = SHADOW_BOX / SHADOW_MAP;
  const across = new THREE.Vector3(0, 1, 0).cross(toSun).normalize();
  const upward = toSun.clone().cross(across);
  const focus = new THREE.Vector3(13.37, 4.2, -21.9);
  follow(focus);
  for (const axis of [across, upward]) {
    const texels = light.target.position.dot(axis) / texel;
    assert.ok(Math.abs(texels - Math.round(texels)) < 1e-6, `${texels} texels`);
  }
  assert.ok(light.target.position.distanceTo(focus) < texel);
});

test('the quality level sets the size of the shadow map and how sharp the ground is filtered', () => {
  const { setDetail } = buildRiver(files);
  setDetail({ shadowMap: 2048, anisotropy: 8 });
  assert.strictEqual(files.color.anisotropy, 8);
  const { light, resizeShadow } = createSun(new THREE.Vector3(0, 1, 0));
  resizeShadow(2048);
  assert.strictEqual(light.shadow.mapSize.x, 2048);
});

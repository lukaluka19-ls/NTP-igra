import test from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import { ARENAS, ARENA_CHOICES, DEFAULT_ARENA, RANDOM_ARENA, pickArena } from '../../src/tenkaichi/view/arenas/arenaTable.js';
import { planCity } from '../../src/tenkaichi/view/arenas/cityPlan.js';
import { PARAPET, ROOF_RADIUS } from '../../src/tenkaichi/view/arenas/rooftopRoof.js';
import { createSun, SHADOW_BOX, SHADOW_MAP } from '../../src/tenkaichi/view/arenas/sunlight.js';
import { createRockViews } from '../../src/tenkaichi/view/arenas/rockViews.js';
import { ARENA_RADIUS } from '../../src/tenkaichi/sim/tuning.js';

const ARENA_KEYS = Object.keys(ARENAS);
// stand-ins for what the loader would have brought
const loadFiles = arena => Object.fromEntries(Object.keys(arena.files).map(name => [name, new THREE.Texture()]));

function buildArena(key) {
  const files = loadFiles(ARENAS[key]);
  const built = ARENAS[key].build(files);
  built.scene.updateMatrixWorld();
  const meshes = built.scene.children.filter(node => node.isMesh);
  return { ...built, files, meshes, ground: meshes.find(mesh => mesh.name === 'ground') };
}
const arenas = Object.fromEntries(ARENA_KEYS.map(key => [key, buildArena(key)]));

const countTriangles = ({ geometry, count = 1 }) => (geometry.index?.count ?? geometry.attributes.position.count) / 3 * count;

function listPlacements(mesh) {
  if (!mesh.isInstancedMesh) return [mesh.matrixWorld];
  return Array.from({ length: mesh.count }, (_, i) => {
    const placement = new THREE.Matrix4();
    mesh.getMatrixAt(i, placement);
    return placement.premultiply(mesh.matrixWorld);
  });
}

// how near the middle anything of the mesh that sticks up from the ground comes
function measureNearestStanding(mesh) {
  const corners = mesh.geometry.attributes.position, corner = new THREE.Vector3();
  let nearest = Infinity;
  for (const placement of listPlacements(mesh)) {
    for (let i = 0; i < corners.count; i++) {
      corner.fromBufferAttribute(corners, i).applyMatrix4(placement);
      if (corner.y > 0.05) nearest = Math.min(nearest, Math.hypot(corner.x, corner.z));
    }
  }
  return nearest;
}

function measureHeight(mesh, x, z) {
  const ray = new THREE.Raycaster(new THREE.Vector3(x, 50, z), new THREE.Vector3(0, -1, 0));
  return ray.intersectObject(mesh)[0]?.point.y;
}

test('the ground is flat at height 0 all over the fighting circle, and the camera may go down to it', () => {
  for (const key of ARENA_KEYS) {
    const { ground, floorAt } = arenas[key];
    for (let ring = 0; ring <= 12; ring++) {
      for (let spoke = 0; spoke < 24; spoke++) {
        const distance = ring / 12 * ARENA_RADIUS, angle = spoke / 24 * Math.PI * 2;
        const x = Math.cos(angle) * distance, z = Math.sin(angle) * distance;
        const height = measureHeight(ground, x, z);
        assert.ok(Math.abs(height) < 1e-6, `${key}: height ${height} at ${distance} m`);
        assert.strictEqual(floorAt(x, z), 0, key);
      }
    }
  }
});

test('nothing but flat paint and light is inside the fighting circle', () => {
  for (const key of ARENA_KEYS) {
    for (const mesh of arenas[key].meshes) assert.ok(measureNearestStanding(mesh) > ARENA_RADIUS, key);
  }
});

const measureNearest = mesh => listPlacements(mesh).reduce((nearest, placement) => {
  const corners = mesh.geometry.attributes.position, corner = new THREE.Vector3();
  for (let i = 0; i < corners.count; i++) {
    corner.fromBufferAttribute(corners, i).applyMatrix4(placement);
    nearest = Math.min(nearest, Math.hypot(corner.x, corner.z));
  }
  return nearest;
}, Infinity);

test('the river\'s rocks, trees and splav stand wholly outside the fighting circle, also under the ground', () => {
  const { meshes, ground } = arenas.river;
  const scenery = meshes.filter(mesh => mesh !== ground && mesh.geometry.type !== 'PlaneGeometry');
  assert.strictEqual(scenery.length, 3);
  for (const mesh of scenery) assert.ok(measureNearest(mesh) > ARENA_RADIUS);
});

test('every arena stays inside its drawing budget, shadows and sky included', () => {
  for (const key of ARENA_KEYS) {
    const { meshes } = arenas[key];
    const casters = meshes.filter(mesh => mesh.castShadow);
    const triangles = [...meshes, ...casters].reduce((sum, mesh) => sum + countTriangles(mesh), 0);
    assert.ok(triangles < 100_000, `${key}: ${triangles} triangles`);
    assert.ok(meshes.length + casters.length + 1 < 40, `${key}: ${meshes.length + casters.length + 1} draw calls`);
  }
});

test('the camera is held above the parapet round the roof', () => {
  const { floorAt, meshes } = arenas.rooftop;
  const radius = (PARAPET.inner + ROOF_RADIUS) / 2;
  const tops = meshes.map(mesh => measureHeight(mesh, radius, 0.5)).filter(height => height !== undefined && height < 5);
  assert.ok(Math.abs(Math.max(...tops) - PARAPET.height) < 0.1);
  assert.ok(floorAt(radius, 0.5) >= PARAPET.height);
});

test('no building near the tower stands higher than the roof, where the camera goes', () => {
  const near = planCity().filter(({ x, z, width, depth }) =>
    Math.hypot(Math.max(0, Math.abs(x) - width / 2), Math.max(0, Math.abs(z) - depth / 2)) < 100);
  assert.ok(near.length > 0);
  for (const building of near) assert.ok(building.top < 0, `a top of ${building.top} m at ${building.x}, ${building.z}`);
});

test('no building of the city reaches into the tower', () => {
  for (const { x, z, width, depth } of planCity()) {
    const nearest = Math.hypot(Math.max(0, Math.abs(x) - width / 2), Math.max(0, Math.abs(z) - depth / 2));
    assert.ok(nearest > ROOF_RADIUS, `${nearest} m`);
  }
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
  for (const key of ARENA_KEYS) {
    const { scene, ground, setDetail } = arenas[key];
    setDetail({ shadowMap: 2048, anisotropy: 8 });
    assert.strictEqual(ground.material.map.anisotropy, 8, key);
    assert.strictEqual(scene.children.find(node => node.isDirectionalLight).shadow.mapSize.x, 2048, key);
  }
});

const listTextures = material => Object.values(material).filter(value => value?.isTexture);

test('leaving an arena frees all it made, and none of the loaded files', () => {
  for (const key of ARENA_KEYS) {
    const { scene, meshes, files, dispose } = buildArena(key);
    const owned = [
      ...meshes.flatMap(mesh => [mesh.geometry, mesh.material, ...listTextures(mesh.material)]),
      scene.background,
    ];
    const loaded = new Set(Object.values(files)), freed = new Set();
    for (const thing of owned) thing.addEventListener('dispose', () => freed.add(thing));
    dispose();
    assert.deepStrictEqual(owned.filter(thing => !loaded.has(thing) && !freed.has(thing)), [], key);
    assert.deepStrictEqual([...freed].filter(thing => loaded.has(thing)), [], key);
  }
});

const coverOf = key => ARENAS[key].cover(loadFiles(ARENAS[key]));

test('the cover of every arena is seen where the sim has it: a ball of the rock\'s radius', () => {
  for (const key of ARENA_KEYS) {
    const corners = coverOf(key).shape.attributes.position, corner = new THREE.Vector3();
    const reaches = Array.from({ length: corners.count }, (_, i) => corner.fromBufferAttribute(corners, i).length());
    assert.ok(Math.max(...reaches) < 1.1, `${key} reaches ${Math.max(...reaches)}`);
    assert.ok(Math.max(...reaches) > 0.95, `${key} reaches ${Math.max(...reaches)}`);
  }
});

test('the views of the cover free the pictures it painted, and not the loaded ones', () => {
  for (const key of ARENA_KEYS) {
    const cover = coverOf(key);
    const freed = [];
    const pictures = [...listTextures(cover.stone), ...listTextures(cover.pieceStone)];
    for (const picture of new Set(pictures)) picture.addEventListener('dispose', () => freed.push(picture));
    createRockViews(cover).dispose();
    assert.strictEqual(freed.length, cover.textures.length, key);
  }
});

test('the arena asked for is the one built, Random draws any of them, and an unknown one is the river', () => {
  assert.deepStrictEqual(ARENA_CHOICES.map(choice => choice.key), [...ARENA_KEYS, RANDOM_ARENA]);
  for (const key of ARENA_KEYS) assert.strictEqual(pickArena(key), key);
  const drawn = new Set(Array.from({ length: 100 }, (_, i) => pickArena(RANDOM_ARENA, () => i / 100)));
  assert.deepStrictEqual([...drawn].sort(), [...ARENA_KEYS].sort());
  assert.strictEqual(pickArena('moon'), DEFAULT_ARENA);
});

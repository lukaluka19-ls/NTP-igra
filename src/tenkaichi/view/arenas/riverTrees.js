// The trees of the river arena, on the flat past the rocks and up the foot of the hills. All of them
// are one mesh. They cast no shadows: the sun's box never reaches that far.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRandom } from '../../sim/random.js';
import { ARENA_RADIUS } from '../../sim/tuning.js';
import { heightAt, isAtMooring, isInRiver } from './riverLand.js';

const TREES = 170, GROVES = 30;
const FROM = ARENA_RADIUS + 16, TO = 165;       // metres from the middle
const GROVE_SPREAD = 11;                        // metres
const TREE_LINE = 17;                           // metres up, above which the hills are bare
const BANK = 4;                                 // metres a tree keeps clear of the water
const BARK = '#4a392c', LEAF = '#46602f', LIT_LEAF = '#5c7a3a';
// of one tree as tall as it comes out at size 1: [across, up, along, how far it reaches]
const CROWN = [[0, 4.9, 0, 2], [1.1, 3.5, 0.5, 1.7], [-0.9, 3.7, -0.7, 1.8]];

function paint(geometry, colour) {
  const { r, g, b } = new THREE.Color(colour);
  const count = geometry.attributes.position.count;
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [r, g, b]).flat(), 3));
  return geometry;
}

function shapeTree() {
  const stem = new THREE.CylinderGeometry(0.16, 0.34, 3.4, 5, 1, true).translate(0, 1.7, 0);
  const trunk = paint(stem.toNonIndexed(), BARK);
  stem.dispose();
  const clumps = CROWN.map(([x, y, z, reach], i) =>
    paint(new THREE.IcosahedronGeometry(reach, 0).translate(x, y, z), i === 0 ? LIT_LEAF : LEAF));
  const parts = [trunk, ...clumps];
  const tree = mergeGeometries(parts);
  parts.forEach(part => part.dispose());
  return tree;
}

const canGrow = (x, z) => {
  const distance = Math.hypot(x, z);
  return distance > FROM && distance < TO && !isInRiver(x, z, BANK) && !isAtMooring(x, z) && heightAt(x, z) < TREE_LINE;
};

const scatter = (random, spread) => (random() + random() - 1) * spread;

// where the trees stand: in groves round the fighting ground, none of them alike
export function placeTrees(random = createRandom(41)) {
  const groves = Array.from({ length: GROVES }, (_, i) => {
    const angle = (i + random()) / GROVES * Math.PI * 2, distance = FROM + 6 + random() ** 1.5 * (TO - FROM - 12);
    return { x: Math.cos(angle) * distance, z: Math.sin(angle) * distance };
  });
  const trees = [];
  while (trees.length < TREES) {
    const grove = groves[Math.floor(random() * GROVES)];    // one in the water or too high up stays bare
    const x = grove.x + scatter(random, GROVE_SPREAD), z = grove.z + scatter(random, GROVE_SPREAD);
    const size = 0.8 + random() * 0.7, tall = 0.85 + random() * 0.4, turn = random() * Math.PI * 2, shade = 0.75 + random() * 0.3;
    if (canGrow(x, z)) trees.push({ x, z, size, tall, turn, shade });
  }
  return trees;
}

export function createTrees() {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
  const trees = placeTrees();
  const mesh = new THREE.InstancedMesh(shapeTree(), material, trees.length);
  const pose = new THREE.Object3D(), shade = new THREE.Color();
  trees.forEach(({ x, z, size, tall, turn, shade: light }, i) => {
    pose.position.set(x, heightAt(x, z) - 0.2, z);
    pose.rotation.set(0, turn, 0);
    pose.scale.set(size, size * tall, size);
    pose.updateMatrix();
    mesh.setMatrixAt(i, pose.matrix);
    mesh.setColorAt(i, shade.setScalar(light));
  });
  return mesh;
}

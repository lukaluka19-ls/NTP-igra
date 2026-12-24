// The splav: a raft with a small kafana on it, moored at the near bank. All of it is one mesh,
// coloured corner by corner, so it costs one draw call.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RIVER, MOORING } from './riverLand.js';

const DECK = { width: 16, depth: 8, y: RIVER.water + 0.75, z: RIVER.z - RIVER.halfWidth + 5 };
const BANK_EDGE = RIVER.z - RIVER.halfWidth - RIVER.bank;

const WOOD = '#8a5a33', DARK_WOOD = '#4d3019', WALL = '#d9c9a3', ROOF = '#9c2f22';
const GLASS = '#1d2a33', DRUM = '#2f5f8a', ROPE = '#c8b27a';

function paint(geometry, colour) {
  const shade = new THREE.Color(colour).toArray();
  const colours = Array.from({ length: geometry.attributes.position.count }, () => shade).flat();
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  return geometry;
}

const block = (size, at, colour) => paint(new THREE.BoxGeometry(...size).translate(...at), colour);

// a round bar from one point to another
function rod(from, to, radius, colour) {
  const start = new THREE.Vector3(...from), along = new THREE.Vector3(...to).sub(start);
  const geometry = new THREE.CylinderGeometry(radius, radius, along.length(), 7);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.clone().normalize()));
  geometry.translate(...start.addScaledVector(along, 0.5).toArray());
  return paint(geometry, colour);
}

const spread = (count, width) => Array.from({ length: count }, (_, i) => -width / 2 + i * width / (count - 1));

function buildDeck() {
  const { width, depth, y, z } = DECK;
  const planks = spread(16, width - 1).map((x, i) => block([0.92, 0.18, depth], [x, y, z], i % 2 ? WOOD : '#7a4d2a'));
  const floats = spread(7, width - 1.6).flatMap(x => [-1, 1].map(side => {
    const drumZ = z + side * (depth / 2 - 0.6);
    return rod([x - 0.8, y - 0.6, drumZ], [x + 0.8, y - 0.6, drumZ], 0.52, DRUM);
  }));
  return [...planks, ...floats, block([width, 0.3, depth - 0.2], [0, y - 0.22, z], DARK_WOOD)];
}

function buildRailing() {
  const { width, depth, y, z } = DECK;
  const far = z + depth / 2 - 0.15, rail = y + 1.1;
  const sides = [-width / 2 + 0.15, width / 2 - 0.15];
  const farPosts = spread(11, width - 0.3).map(x => rod([x, y, far], [x, rail, far], 0.07, DARK_WOOD));
  const sidePosts = sides.flatMap(x => spread(5, depth - 0.3).map(offset => rod([x, y, z + offset], [x, rail, z + offset], 0.07, DARK_WOOD)));
  const sideRails = sides.map(x => rod([x, rail, z - depth / 2 + 0.15], [x, rail, far], 0.09, WOOD));
  return [...farPosts, ...sidePosts, ...sideRails, rod([sides[0], rail, far], [sides[1], rail, far], 0.09, WOOD)];
}

// a three-sided cylinder lying along x, pressed flat, is a gable roof
function buildRoof(x, eaves, z) {
  const roof = new THREE.CylinderGeometry(3, 3, 8.2, 3, 1, false, Math.PI / 2 * 3).rotateZ(Math.PI / 2);
  roof.computeBoundingBox();
  roof.translate(0, -roof.boundingBox.min.y, 0).scale(1, 0.5, 1).translate(x, eaves, z);
  return paint(roof, ROOF);
}

function buildKafana() {
  const x = 2.6, z = DECK.z + 0.8, floor = DECK.y + 0.09, front = z - 2;
  const windows = [-2.3, 2.3].map(offset => block([1.3, 1, 0.1], [x + offset, floor + 1.6, front], GLASS));
  return [
    block([7, 2.6, 4], [x, floor + 1.3, z], WALL),
    block([1.2, 1.9, 0.1], [x, floor + 0.95, front], DARK_WOOD),
    ...windows,
    buildRoof(x, floor + 2.6, z),
  ];
}

// a gangway, two posts on the bank and the ropes that hold the raft to them
function buildMooring() {
  const near = DECK.z - DECK.depth / 2;
  const gangway = rod([-5, 0.02, BANK_EDGE - 0.5], [-5, DECK.y, near + 0.4], 0.12, DARK_WOOD);
  const boards = rod([-4.2, 0.02, BANK_EDGE - 0.5], [-4.2, DECK.y, near + 0.4], 0.12, DARK_WOOD);
  const steps = spread(12, 1).map(offset => {
    const share = offset + 0.5;
    const y = THREE.MathUtils.lerp(0.14, DECK.y + 0.1, share);
    return block([1.1, 0.07, 0.4], [-4.6, y, THREE.MathUtils.lerp(BANK_EDGE - 0.4, near + 0.3, share)], WOOD);
  });
  const ties = [-9, 9].flatMap(x => [
    rod([x, -0.5, BANK_EDGE - 0.8], [x, 0.9, BANK_EDGE - 0.8], 0.18, DARK_WOOD),
    rod([x, 0.75, BANK_EDGE - 0.8], [x * 0.85, DECK.y, near + 0.2], 0.05, ROPE),
  ]);
  return [gangway, boards, ...steps, ...ties];
}

export function createSplav() {
  const parts = [...buildDeck(), ...buildRailing(), ...buildKafana(), ...buildMooring()];
  const geometry = mergeGeometries(parts);
  parts.forEach(part => part.dispose());
  const splav = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  splav.position.x = MOORING.x;
  splav.castShadow = true;
  splav.receiveShadow = true;
  return splav;
}

// The land of the river arena: a flat round fighting ground, the river bed past it, hills and rocks.

import * as THREE from 'three';
import { createRandom } from '../../sim/random.js';
import { ARENA_RADIUS } from '../../sim/tuning.js';

// the river runs along x; its near bank starts past the fighting ground
export const RIVER = { z: 84, halfWidth: 14, bank: 6, depth: 2.4, water: -0.35 };
export const LAND_REACH = 320;                 // metres from the middle to the edge of the land

const HILLS_FROM = 80, HILL_SLOPE = 0.28, HILL_TOP = 40;
const VALLEY = 60;                             // metres from the river at which hills stand at full height
const TILE = 6;                                // metres of ground one texture covers

function riseAt(x, z) {
  const beyond = Math.max(0, Math.hypot(x, z) - HILLS_FROM);
  const rolls = 0.62 + 0.26 * Math.sin(x * 0.045) * Math.cos(z * 0.038 + 1.7) + 0.12 * Math.sin((x - z) * 0.11);
  return Math.min(beyond * HILL_SLOPE, HILL_TOP) * rolls;
}

export function heightAt(x, z) {
  const fromRiver = Math.abs(z - RIVER.z);
  const bankTop = RIVER.halfWidth + RIVER.bank;
  const wetness = 1 - THREE.MathUtils.smoothstep(fromRiver, RIVER.halfWidth, bankTop);
  const hills = riseAt(x, z) * THREE.MathUtils.smoothstep(fromRiver, bankTop, VALLEY);
  return hills * (1 - wetness) - RIVER.depth * wetness;
}

// grid lines, close together where the ground is seen from near or changes fast
function listGridLines() {
  const flat = [0, 6, 12, 18, 24, 30, 36, 42, 48, 54, 60];
  const hills = Array.from({ length: 21 }, (_, i) => 65 + i * 6);
  const far = [199, 215, 235, 260, 290, LAND_REACH];
  return [...flat, ...hills, ...far].flatMap(line => line ? [-line, line] : [line]);
}
const BANK_LINES = [-20, -18, -16, -14, -12, 12, 14, 16, 18, 20].map(offset => RIVER.z + offset);
const sortLines = lines => [...new Set(lines)].sort((a, b) => a - b);

const DRY = new THREE.Color('#ffffff'), GRASS = new THREE.Color('#aec184');
const FOREST = new THREE.Color('#5f7a48'), WET = new THREE.Color('#8a8072');

// breaks up the repeating texture: grass patches, darker hills, a wet river bed
function tintGround(x, y, z) {
  const patch = Math.sin(x * 0.11) * Math.cos(z * 0.13) + Math.sin((x + z) * 0.047);
  const colour = DRY.clone().lerp(GRASS, THREE.MathUtils.smoothstep(patch, -0.2, 1.2));
  colour.lerp(FOREST, THREE.MathUtils.smoothstep(y, 1, 14));
  return colour.lerp(WET, THREE.MathUtils.smoothstep(-y, 0, 0.8));
}

function measureGround(xLines, zLines) {
  const positions = [], uvs = [], colours = [];
  for (const z of zLines) {
    for (const x of xLines) {
      const y = heightAt(x, z);
      positions.push(x, y, z);
      uvs.push(x / TILE, -z / TILE);
      colours.push(...tintGround(x, y, z).toArray());
    }
  }
  return { positions, uvs, colours };
}

// two triangles for every cell of the grid, facing up
function listFaces(columns, rows) {
  const faces = [];
  for (let row = 0; row < rows - 1; row++) {
    for (let column = 0; column < columns - 1; column++) {
      const a = row * columns + column, b = a + 1, c = a + columns, d = c + 1;
      faces.push(a, c, b, b, c, d);
    }
  }
  return faces;
}

function shapeGround() {
  const xLines = sortLines(listGridLines());
  const zLines = sortLines([...listGridLines(), ...BANK_LINES]);
  const { positions, uvs, colours } = measureGround(xLines, zLines);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setIndex(listFaces(xLines.length, zLines.length));
  geometry.computeVertexNormals();
  return geometry;
}

export function createGround({ color, normal, arm }) {
  const material = new THREE.MeshStandardMaterial({ map: color, normalMap: normal, roughnessMap: arm, aoMap: arm, vertexColors: true });
  const ground = new THREE.Mesh(shapeGround(), material);
  ground.name = 'ground';
  ground.receiveShadow = true;
  return ground;
}

// an icosahedron with its corners pushed in and out; corners that meet move together
function shapeRock() {
  const geometry = new THREE.IcosahedronGeometry(1, 1);
  const corners = geometry.attributes.position;
  const corner = new THREE.Vector3();
  for (let i = 0; i < corners.count; i++) {
    corner.fromBufferAttribute(corners, i);
    const bump = 1 + 0.28 * Math.sin(corner.x * 5.3 + corner.y * 3.1) * Math.cos(corner.z * 4.7 - corner.y * 2.3);
    corner.multiplyScalar(bump);
    corners.setXYZ(i, corner.x, corner.y, corner.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

const ROCKS = 240, ROCKS_FROM = ARENA_RADIUS + 3, ROCKS_TO = 170;
const WIDEST_ROCK = 1.7;                       // times its size: the widest a rock reaches from its middle
const ROCK_LINE = 2.5;                         // higher up, rocks without shadows seem to float
export const MOORING = { x: -16, clearance: 14 };

// margin: metres of bank kept clear as well
export const isInRiver = (x, z, margin = 0) => Math.abs(z - RIVER.z) < RIVER.halfWidth + margin;
export const isAtMooring = (x, z) => Math.abs(x - MOORING.x) < MOORING.clearance && Math.abs(z - RIVER.z) < VALLEY / 2;

// where the rocks lie: a broken ring of small ones around the fighting ground, larger ones further out
export function placeRocks(random = createRandom(7)) {
  const rocks = [];
  while (rocks.length < ROCKS) {
    const angle = random() * Math.PI * 2;
    const reach = random() ** 2;                 // most of them close to the ground they ring
    const size = 0.8 + random() * 1.8 + reach * 3;
    const distance = Math.max(ROCKS_FROM + (ROCKS_TO - ROCKS_FROM) * reach, ARENA_RADIUS + size * WIDEST_ROCK);
    const x = Math.cos(angle) * distance, z = Math.sin(angle) * distance;
    const turn = random() * Math.PI * 2, squash = 0.5 + random() * 0.5, shade = 0.75 + random() * 0.35;
    if (!isInRiver(x, z) && !isAtMooring(x, z) && heightAt(x, z) < ROCK_LINE) rocks.push({ x, z, size, turn, squash, shade });
  }
  return rocks;
}

export function createRocks({ color, normal }) {
  // bluer than the ground it shares its picture with, so stone reads grey beside grass
  const material = new THREE.MeshStandardMaterial({ map: color, normalMap: normal, roughness: 0.95, flatShading: true });
  material.color.setRGB(1.15, 1.2, 1.45);
  const rocks = placeRocks();
  const mesh = new THREE.InstancedMesh(shapeRock(), material, rocks.length);
  const pose = new THREE.Object3D(), shade = new THREE.Color();
  rocks.forEach(({ x, z, size, turn, squash, shade: light }, i) => {
    pose.position.set(x, heightAt(x, z) + size * squash * 0.1, z);
    pose.rotation.set(0, turn, 0);
    pose.scale.set(size, size * squash, size);
    pose.updateMatrix();
    mesh.setMatrixAt(i, pose.matrix);
    mesh.setColorAt(i, shade.setScalar(light));
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

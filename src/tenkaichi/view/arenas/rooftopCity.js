// The city round the tower, built from its plan: the fronts of the buildings, what stands on their
// roofs, the neon boards, the streets far below with their traffic, the warning lamps and the
// searchlights. None of it can be reached. The roof the fight is on is at height 0.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPart } from '../../abilities/shapes.look.js';
import { createRandom } from '../../sim/random.js';
import { createSheet, locateRound } from './painting.js';
import { FRONTS, WINDOWS, WINDOW_METRES, paintFront, paintStreets, paintTraffic } from './rooftopTextures.js';
import { BOARDS, BOARD_SHAPE, locateBoard, paintBoards } from './rooftopSigns.js';
import { ROOF_RADIUS } from './rooftopRoof.js';
import {
  BLOCK, BOARD_SPOTS, CITY_EDGE, CROWNS, MAST, STREET, TWINS, between, onBearing, pick,
} from './cityPlan.js';

const GROUND = 1100;
const FRONT_METRES = { across: WINDOW_METRES.width * WINDOWS, up: WINDOW_METRES.height * WINDOWS };
const FULL = Math.PI * 2, degrees = THREE.MathUtils.degToRad;

// ---------- fronts ----------

// the four walls of a box; each starts its picture at another window, so no two look alike
function addWalls(sheet, { x, z, width, depth, bottom, top, tint }, random) {
  const colour = new THREE.Color(tint).toArray();
  const halfX = width / 2, halfZ = depth / 2;
  const corners = [[x - halfX, z + halfZ], [x + halfX, z + halfZ], [x + halfX, z - halfZ], [x - halfX, z - halfZ]];
  corners.forEach(([fromX, fromZ], side) => {
    const [toX, toZ] = corners[(side + 1) % 4];
    const across = Math.hypot(toX - fromX, toZ - fromZ) / FRONT_METRES.across;
    const u = Math.floor(random() * WINDOWS) / WINDOWS, shift = Math.floor(random() * WINDOWS) / WINDOWS;
    const low = bottom / FRONT_METRES.up + shift, high = top / FRONT_METRES.up + shift;
    sheet.quad([[fromX, bottom, fromZ], [toX, bottom, toZ], [toX, top, toZ], [fromX, top, fromZ]],
      { colour, uv: [[u, low], [u + across, low], [u + across, high], [u, high]] });
  });
}

const TOWER_SIDES = 96;

// the walls of the tower under the roof
function addTower(sheet) {
  const radius = ROOF_RADIUS - 0.05;
  const windows = Math.round(FULL * radius / WINDOW_METRES.width) / WINDOWS;
  for (let i = 0; i < TOWER_SIDES; i++) {
    const from = i / TOWER_SIDES * FULL, to = (i + 1) / TOWER_SIDES * FULL;
    const left = -(i + 1) / TOWER_SIDES * windows, right = -i / TOWER_SIDES * windows;
    const low = STREET / FRONT_METRES.up, high = -1 / FRONT_METRES.up;
    sheet.quad([locateRound(radius, to, STREET), locateRound(radius, from, STREET), locateRound(radius, from, -1), locateRound(radius, to, -1)],
      { uv: [[left, low], [right, low], [right, high], [left, high]] });
  }
}

const FINISHES = [{ roughness: 0.22, metalness: 0.65 }, { roughness: 0.65, metalness: 0.1 }, { roughness: 0.9, metalness: 0 }];

function createFront(style, sheet) {
  const { color, glow } = paintFront(FRONTS[style]);
  const material = new THREE.MeshStandardMaterial({
    map: color, emissiveMap: glow, emissive: '#ffffff', emissiveIntensity: 1.5, vertexColors: true, ...FINISHES[style],
  });
  return new THREE.Mesh(sheet.build(), material);
}

export function createFronts(buildings, random = createRandom(19)) {
  const sheets = FRONTS.map(() => createSheet());
  addTower(sheets[0]);
  for (const building of buildings) addWalls(sheets[building.style], building, random);
  return sheets.map((sheet, style) => createFront(style, sheet));
}

// ---------- what stands on the roofs ----------

const ROOF_GREY = '#3b3550', TANK = '#8a5a44', TANK_ROOF = '#5b4a58', STEEL = '#4a4f63', PLANT = '#7d8296', CONCRETE = '#8d8496';

const box = (size, at, colour) => createPart(new THREE.BoxGeometry(...size), colour, at);
const drum = (radiusTop, radiusBottom, height, at, colour, sides = 10) =>
  createPart(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, sides), colour, at);

function addCap(sheet, { x, z, width, depth, top }) {
  const colour = new THREE.Color(ROOF_GREY).toArray();
  const halfX = width / 2, halfZ = depth / 2;
  sheet.quad([[x - halfX, top, z + halfZ], [x + halfX, top, z + halfZ], [x + halfX, top, z - halfZ], [x - halfX, top, z - halfZ]], { colour });
}

// the old wooden tank on its legs
const buildTank = (x, y, z) => [
  ...[-1.5, 1.5].flatMap(dx => [-1.5, 1.5].map(dz => box([0.3, 3, 0.3], [x + dx, y + 1.5, z + dz], STEEL))),
  drum(2.4, 2.4, 3.6, [x, y + 4.8, z], TANK),
  createPart(new THREE.ConeGeometry(2.7, 1.6, 10), TANK_ROOF, [x, y + 7.4, z]),
];
const buildCooler = (x, y, z) => [box([4.5, 1.8, 3], [x, y + 0.9, z], PLANT)];
const buildHead = (x, y, z) => [box([4, 3.2, 4], [x, y + 1.6, z], CONCRETE)];
const buildAerial = (x, y, z) => [
  box([0.22, 9, 0.22], [x, y + 4.5, z], STEEL), box([2.4, 0.16, 0.16], [x, y + 7, z], STEEL), box([1.6, 0.16, 0.16], [x, y + 8.2, z], STEEL),
];
const FURNITURE = [buildTank, buildCooler, buildCooler, buildHead, buildAerial];
const FURNISHED_WITHIN = 280;

// a couple of things on each roof near enough to be made out
function furnish({ x, z, width, depth, top, bottom }, random) {
  if (bottom > STREET || Math.hypot(x, z) > FURNISHED_WITHIN) return [];
  return [-1, 1].filter(() => random() < 0.6).flatMap(side =>
    pick(FURNITURE, random)(x + side * width / 4, top, z + between(-depth / 4, depth / 4, random)));
}

// the round restaurant on the taller twin, and the television mast
const buildLandmarks = () => [
  drum(11, 9, 5, [TWINS.x - 15, 84.5, TWINS.z], CONCRETE, 16), drum(3, 3, 4, [TWINS.x - 15, 80, TWINS.z], STEEL),
  drum(12, 12, 1, [TWINS.x - 15, 87.5, TWINS.z], ROOF_GREY, 16),
  drum(2.2, 6, MAST.height - STREET, [MAST.x, (MAST.height + STREET) / 2, MAST.z], CONCRETE, 6),
  drum(12, 6, 8, [MAST.x, 104, MAST.z], PLANT, 14), drum(7, 11, 4, [MAST.x, 110, MAST.z], ROOF_GREY, 14),
  drum(0.4, 1.2, 40, [MAST.x, MAST.height + 20, MAST.z], STEEL, 6),
];

export function createRooftops(buildings, random = createRandom(23)) {
  const caps = createSheet();
  buildings.forEach(building => addCap(caps, building));
  const things = [
    ...buildings.flatMap(building => furnish(building, random)), ...buildLandmarks(),
    ...BOARD_SPOTS.flatMap(buildPosts),
  ];
  // the things have an index and the caps none
  const parts = [caps.build(), ...things.map(part => part.toNonIndexed())];
  const geometry = mergeGeometries(parts);
  [...parts, ...things].forEach(part => part.dispose());
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
}

// ---------- neon ----------

// the ends of a board's foot, as one in the middle of the roof sees them
function locateFoot({ bearing, radius, width }) {
  const { x, z } = onBearing(bearing, radius);
  const right = { x: -Math.cos(degrees(bearing)) * width / 2, z: Math.sin(degrees(bearing)) * width / 2 };
  return { left: [x - right.x, z - right.z], right: [x + right.x, z + right.z] };
}

function buildPosts(spot) {
  const { left, right } = locateFoot(spot);
  const inFrom = share => left.map((end, i) => (end + (right[i] - end) * share) * 1.004);    // just behind the board
  return [0.15, 0.85].map(inFrom).map(([x, z]) => box([0.6, 7, 0.6], [x, spot.foot - 2, z], STEEL));
}

export function createBoards() {
  const sheet = createSheet();
  BOARD_SPOTS.forEach((spot, i) => {
    const { left: [leftX, leftZ], right: [rightX, rightZ] } = locateFoot(spot);
    const head = spot.foot + spot.width * BOARD_SHAPE;
    sheet.quad([[leftX, spot.foot, leftZ], [rightX, spot.foot, rightZ], [rightX, head, rightZ], [leftX, head, leftZ]],
      { uv: locateBoard(i % BOARDS.length) });
  });
  const material = new THREE.MeshBasicMaterial({ map: paintBoards(), toneMapped: false });
  return new THREE.Mesh(sheet.build(), material);
}

// a bright band round the top of some buildings, and round the tower itself some floors down
export function addCrowns(sheet, buildings) {
  for (const { x, z, width, depth, top, crown } of buildings.filter(building => building.crown)) {
    const halfX = width / 2 + 0.1, halfZ = depth / 2 + 0.1;
    const corners = [[x - halfX, z + halfZ], [x + halfX, z + halfZ], [x + halfX, z - halfZ], [x - halfX, z - halfZ]];
    corners.forEach(([fromX, fromZ], side) => {
      const [toX, toZ] = corners[(side + 1) % 4];
      sheet.quad([[fromX, top - 1, fromZ], [toX, top - 1, toZ], [toX, top, toZ], [fromX, top, fromZ]], { colour: crown });
    });
  }
  for (const [y, colour] of [[-3, CROWNS[1]], [-31, CROWNS[0]]]) addBand(sheet, ROOF_RADIUS + 0.15, y, colour);
}

function addBand(sheet, radius, y, colour) {
  for (let i = 0; i < TOWER_SIDES; i++) {
    const from = i / TOWER_SIDES * FULL, to = (i + 1) / TOWER_SIDES * FULL;
    sheet.quad([locateRound(radius, to, y), locateRound(radius, from, y), locateRound(radius, from, y + 0.5), locateRound(radius, to, y + 0.5)],
      { colour });
  }
}

// ---------- warning lamps ----------

const LAMP_RED = new THREE.Color('#ff3b30');
const BLINKS_A_SECOND = 0.6;    // well under the three flashes a second that can harm

const listMastLamps = () => [
  [MAST.x, MAST.height + 41, MAST.z], [MAST.x, 113, MAST.z - 9], [MAST.x, 62, MAST.z - 4], [TWINS.x - 15, 89.5, TWINS.z],
];

export function createLamps(buildings) {
  const tall = buildings.filter(building => building.top > 48).map(({ x, z, top }) => [x, top + 1.2, z]);
  const lamps = [...tall, ...listMastLamps()].map(at => new THREE.OctahedronGeometry(1.1).translate(...at));
  const geometry = mergeGeometries(lamps);
  lamps.forEach(lamp => lamp.dispose());
  const material = new THREE.MeshBasicMaterial({ color: LAMP_RED, fog: false, toneMapped: false });
  const mesh = new THREE.Mesh(geometry, material);

  function blink(seconds) {
    const share = 0.35 + 0.65 * Math.max(0, Math.sin(seconds * BLINKS_A_SECOND * FULL));
    material.color.copy(LAMP_RED).multiplyScalar(share);
  }
  return { mesh, blink };
}

// ---------- the streets ----------

export function createStreets() {
  const map = paintStreets();
  const tiles = GROUND / BLOCK;
  map.repeat.setScalar(tiles);
  // the roads run half way between the middles of the blocks
  map.offset.set((-0.5 - tiles / 2) % 1 + 1, (0.5 - tiles / 2) % 1 + 1);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(GROUND, GROUND).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map }));
  ground.position.y = STREET;
  return ground;
}

const STRETCH = 80, LANE_GAP = 1.9, LANE_WIDTH = 1.3, DRIVE_SPEED = 0.14;    // metres, metres, metres, pictures a second
const HEADLIGHTS = [1, 0.86, 0.66], TAILLIGHTS = [1, 0.14, 0.08];

// a lane along the line at `across`, running along z, or along x with isTurned
function addLane(sheet, across, isTurned, colour, way) {
  const at = (side, along) => (isTurned ? [along, STREET + 0.5, side] : [side, STREET + 0.5, along]);
  const near = across - LANE_WIDTH / 2, far = across + LANE_WIDTH / 2;
  const corners = [at(near, -CITY_EDGE), at(far, -CITY_EDGE), at(far, CITY_EDGE), at(near, CITY_EDGE)];
  const start = -CITY_EDGE / STRETCH * way, end = CITY_EDGE / STRETCH * way;
  const uv = [[start, 0], [start, 1], [end, 1], [end, 0]];
  sheet.quad(corners, { colour, uv });    // seen from either side, so the turned lanes need no other order
}

export function createTraffic() {
  const sheet = createSheet();
  const count = Math.floor(CITY_EDGE / BLOCK);
  for (let i = -count; i < count; i++) {
    for (const isTurned of [false, true]) {
      const road = (i + 0.5) * BLOCK;
      addLane(sheet, road - LANE_GAP, isTurned, HEADLIGHTS, 1);
      addLane(sheet, road + LANE_GAP, isTurned, TAILLIGHTS, -1);
    }
  }
  const map = paintTraffic();
  const material = new THREE.MeshBasicMaterial({
    map, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(sheet.build(), material);
  const drive = seconds => { map.offset.x = seconds * DRIVE_SPEED % 1; };
  return { mesh, drive };
}

// ---------- searchlights ----------

const BEAM = { length: 260, mouth: 16, throat: 0.8 };
const BEAM_FOOTS = [{ bearing: 38, radius: 210, y: 8 }, { bearing: -52, radius: 250, y: 14 }];

// bright at the lamp, gone by the far end
function shapeBeam() {
  const geometry = new THREE.CylinderGeometry(BEAM.mouth, BEAM.throat, BEAM.length, 14, 1, true).translate(0, BEAM.length / 2, 0);
  const heights = geometry.attributes.position;
  const colours = new Float32Array(heights.count * 3);
  for (let i = 0; i < heights.count; i++) {
    const left = (1 - heights.getY(i) / BEAM.length) * 0.032;
    colours.set([left * 0.75, left * 0.85, left * 1.3], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  return geometry;
}

export function createBeams() {
  const geometry = shapeBeam();
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, BEAM_FOOTS.length);    // both in one draw call
  mesh.frustumCulled = false;       // they sweep, and its bounds would be those of where they first stood
  const beam = new THREE.Object3D();

  function sweep(seconds) {
    BEAM_FOOTS.forEach(({ bearing, radius, y }, i) => {
      const { x, z } = onBearing(bearing, radius);
      beam.position.set(x, y, z);
      beam.rotation.set(0.22 * Math.sin(seconds * 0.17 + i * 2), 0, 0.42 * Math.sin(seconds * 0.23 + i * 4));
      beam.updateMatrix();
      mesh.setMatrixAt(i, beam.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }
  sweep(0);
  return { mesh, sweep };
}

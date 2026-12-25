// The roof the fight is on, a round tower's: wet slabs, painted lines, a parapet, the plant that
// stands between the two, and the lights that show where the fighting ground ends.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPart } from '../../abilities/shapes.look.js';
import { createRandom } from '../../sim/random.js';
import { ARENA_RADIUS } from '../../sim/tuning.js';
import { addRingPiece, createSheet, locateRound, readRoughNoise } from './painting.js';
import { PUDDLE_TILE, ROOF_TILE, measurePuddle } from './rooftopTextures.js';

export const ROOF_RADIUS = 74;                      // metres: the outer face of the parapet
export const PARAPET = { inner: 72.6, height: 1.1 };
const FULL = Math.PI * 2, SEGMENTS = 96, RINGS = 37;
const PAINT_Y = 0.012, LAMP_Y = 0.02;

const PALE_PAINT = [0.42, 0.4, 0.46], HAZARD = [0.6, 0.37, 0.05], HAZARD_GAP = [0.035, 0.03, 0.045];
const CONCRETE = '#776c80', COPING = '#968a9a', METAL = '#7b8196', DARK_METAL = '#34364a', DUCT = '#666d80';
const CYAN = [0.1, 1.6, 2.1], PINK = [2.1, 0.18, 1.1], AMBER = [2.2, 1.1, 0.2];

// darker where it is wet and along the foot of the parapet, mottled everywhere
function tintRoof(x, z) {
  const mottle = 0.87 + readRoughNoise(x / 17 + 64, z / 17 + 64, 128, 9, 3) * 0.3;
  const grime = 1 - 0.3 * THREE.MathUtils.smoothstep(Math.hypot(x, z), ROOF_RADIUS - 12, ROOF_RADIUS - 1);
  const wet = 1 - 0.22 * measurePuddle(x / PUDDLE_TILE, -z / PUDDLE_TILE);
  return mottle * grime * wet;
}

function shapeFloor() {
  const positions = [], uvs = [], colours = [], faces = [];
  for (let ring = 0; ring <= RINGS; ring++) {
    for (let spoke = 0; spoke <= SEGMENTS; spoke++) {
      const [x, y, z] = locateRound(ring / RINGS * PARAPET.inner, spoke / SEGMENTS * FULL, 0);
      positions.push(x, y, z);
      uvs.push(x / ROOF_TILE, -z / ROOF_TILE);
      const tint = tintRoof(x, z);
      colours.push(tint, tint, tint);
    }
  }
  for (let ring = 0; ring < RINGS; ring++) {
    for (let spoke = 0; spoke < SEGMENTS; spoke++) {
      const a = ring * (SEGMENTS + 1) + spoke, b = a + 1, c = a + SEGMENTS + 1, d = c + 1;
      faces.push(a, b, d, a, d, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

// sky: what the puddles mirror, held back so that they look wet and not frozen
export function createFloor({ color, normal, roughness }, sky) {
  const material = new THREE.MeshStandardMaterial({
    map: color, normalMap: normal, roughnessMap: roughness, roughness: 1, vertexColors: true, envMap: sky, envMapIntensity: 0.7,
  });
  const floor = new THREE.Mesh(shapeFloor(), material);
  floor.name = 'ground';
  floor.receiveShadow = true;
  return floor;
}

function paintRing(sheet, { inner, outer, colours, pieces, y = PAINT_Y }) {
  for (let i = 0; i < pieces; i++) {
    addRingPiece(sheet, { inner, outer, y, from: i / pieces * FULL, to: (i + 1) / pieces * FULL }, { colour: colours[i % colours.length] });
  }
}

const TITLE_UNIT = { across: 0.45, along: 0.7 };    // longer than wide, as paint on a road
const LETTER = { width: 5, height: 7, gap: 1 };
const bar = (left, right, top, bottom) => [[left, bottom], [right, bottom], [right, top], [left, top]];
// letters as strokes, in units from the top left of each
const A = [bar(0, 1.2, 0, 7), bar(3.8, 5, 0, 7), bar(1.2, 3.8, 0, 1.2), bar(1.2, 3.8, 3.2, 4.4)];
const R = [bar(0, 1.2, 0, 7), bar(1.2, 5, 0, 1.2), bar(3.8, 5, 1.2, 3.2), bar(1.2, 5, 3.2, 4.4), [[3.8, 7], [5, 7], [3, 4.4], [1.8, 4.4]]];
const E = [bar(0, 1.2, 0, 7), bar(1.2, 5, 0, 1.2), bar(1.2, 4, 2.9, 4.1), bar(1.2, 5, 5.8, 7)];
const N = [bar(0, 1.2, 0, 7), bar(3.8, 5, 0, 7), [[3.4, 7], [5, 7], [1.6, 0], [0, 0]]];
const TITLE = [A, R, E, N, A];

// in the middle, read the right way up from where you start
function paintTitle(sheet) {
  const width = TITLE.length * (LETTER.width + LETTER.gap) - LETTER.gap;
  const place = (column, row) => [(width / 2 - column) * TITLE_UNIT.across, PAINT_Y, (LETTER.height / 2 - row) * TITLE_UNIT.along];
  TITLE.forEach((strokes, letter) => {
    const start = letter * (LETTER.width + LETTER.gap);
    for (const stroke of strokes) sheet.quad(stroke.map(([u, v]) => place(start + u, v)), { colour: PALE_PAINT });
  });
}

// a pointed mark at each quarter, pointing in
function paintArrow(sheet, angle) {
  const spot = (radius, across) => locateRound(radius, angle + across / radius, PAINT_Y);
  for (const radius of [47, 50.5]) {
    for (const side of [-1, 1]) {
      const corners = [spot(radius, 0), spot(radius + 1, 0), spot(radius + 3.2, side * 3), spot(radius + 2.2, side * 3)];
      sheet.quad(side < 0 ? corners : [...corners].reverse(), { colour: HAZARD });
    }
  }
}

export function createPaint() {
  const sheet = createSheet();
  paintRing(sheet, { inner: ARENA_RADIUS - 0.75, outer: ARENA_RADIUS, colours: [HAZARD, HAZARD_GAP], pieces: 160 });
  paintRing(sheet, { inner: 7.6, outer: 8, colours: [PALE_PAINT], pieces: 72 });
  paintRing(sheet, { inner: 30, outer: 30.25, colours: [PALE_PAINT, [0.08, 0.07, 0.1]], pieces: 96 });
  for (let quarter = 0; quarter < 4; quarter++) paintArrow(sheet, quarter * Math.PI / 2);
  paintTitle(sheet);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -1 });
  const paint = new THREE.Mesh(sheet.build(), material);
  paint.receiveShadow = true;
  return paint;
}

function buildParapet() {
  const sheet = createSheet();
  const { inner, height } = PARAPET;
  for (let i = 0; i < SEGMENTS; i++) {
    const from = i / SEGMENTS * FULL, to = (i + 1) / SEGMENTS * FULL;
    sheet.quad([locateRound(inner, from, 0), locateRound(inner, to, 0), locateRound(inner, to, height), locateRound(inner, from, height)]);
    addRingPiece(sheet, { inner, outer: ROOF_RADIUS, from, to, y: height });
    sheet.quad([locateRound(ROOF_RADIUS, to, -1), locateRound(ROOF_RADIUS, from, -1),
      locateRound(ROOF_RADIUS, from, height), locateRound(ROOF_RADIUS, to, height)]);
  }
  return paintByHeight(sheet.build(), height);
}

// the coping paler than the wall under it
function paintByHeight(geometry, top) {
  const heights = geometry.attributes.position, colours = geometry.attributes.color;
  const wall = new THREE.Color(CONCRETE), coping = new THREE.Color(COPING);
  for (let i = 0; i < heights.count; i++) {
    const colour = heights.getY(i) > top - 0.01 && geometry.attributes.normal.getY(i) > 0.5 ? coping : wall;
    colours.setXYZ(i, colour.r, colour.g, colour.b);
  }
  return geometry;
}

const box = (size, at, colour, turn) => createPart(new THREE.BoxGeometry(...size), colour, at, turn);
const can = (radius, height, at, colour, sides = 10) => createPart(new THREE.CylinderGeometry(radius, radius, height, sides), colour, at);

// each made round its own middle, standing on the roof, its front towards -z
const PLANT = Object.freeze({
  cooler: () => [
    box([2.6, 1.3, 1.6], [0, 0.75, 0], METAL), box([2.7, 0.12, 1.7], [0, 0.06, 0], DARK_METAL),
    ...[-0.62, 0.62].flatMap(x => [can(0.52, 0.1, [x, 1.45, 0], DARK_METAL), can(0.1, 0.16, [x, 1.47, 0], COPING, 6)]),
    ...[0.45, 0.75, 1.05].map(y => box([2.3, 0.08, 0.05], [0, y, -0.82], DARK_METAL)),
  ],
  duct: () => [
    box([4.4, 0.6, 0.8], [0, 0.55, 0], DUCT), box([0.8, 1.1, 0.8], [-1.8, 0.55, 0], DUCT),
    ...[-1.2, 0.2, 1.6].map(x => box([0.14, 0.7, 0.9], [x, 0.55, 0], DARK_METAL)),
    box([0.18, 0.3, 0.6], [1.9, 0.15, 0], DARK_METAL),
  ],
  vents: () => [-0.9, 0, 0.9].flatMap((x, i) => [
    can(0.22, 0.8 + i * 0.2, [x, (0.8 + i * 0.2) / 2, 0], DARK_METAL), can(0.38, 0.14, [x, 0.87 + i * 0.2, 0], METAL),
  ]),
  dish: () => [
    can(0.09, 1.1, [0, 0.55, 0], DARK_METAL, 6),
    createPart(new THREE.SphereGeometry(0.9, 14, 4, 0, FULL, 0, 0.75), COPING, [0, 1.95, 0.32], [-2.2, 0, 0]),
    can(0.05, 0.7, [0, 1.45, -0.3], DARK_METAL, 5),
  ],
  stairs: () => [
    box([3.6, 2.2, 3], [0, 1.1, 0], CONCRETE), box([4, 0.18, 3.4], [0, 2.29, 0], COPING),
    box([1.1, 1.8, 0.08], [0.6, 0.9, -1.52], DARK_METAL),
  ],
});

const PLANT_KINDS = Object.keys(PLANT);
const PLANT_RING = { from: 63.5, to: 70 }, PLANT_SPOTS = 34;

// where the plant stands: round the roof, past the lights that end the fighting ground
export function placePlant(random = createRandom(31)) {
  return Array.from({ length: PLANT_SPOTS }, (_, i) => ({
    kind: PLANT_KINDS[Math.floor(random() * PLANT_KINDS.length)],
    angle: (i + 0.2 + random() * 0.6) / PLANT_SPOTS * FULL,
    radius: PLANT_RING.from + random() * (PLANT_RING.to - PLANT_RING.from),
  }));
}

// faces the middle of the roof
function buildPlant({ kind, angle, radius }) {
  const parts = PLANT[kind]();
  const turn = Math.PI / 2 - angle;
  for (const part of parts) part.rotateY(turn).translate(...locateRound(radius, angle, 0));
  return parts;
}

// the wall and all that stands by it, one mesh. createPart gives geometry with an index, the parapet none
export function createRoofPlant() {
  const parts = placePlant().flatMap(buildPlant).map(part => {
    const flat = part.toNonIndexed();
    part.dispose();
    return flat;
  });
  const all = [buildParapet(), ...parts];
  const geometry = mergeGeometries(all);
  all.forEach(part => part.dispose());
  const plant = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.15 }));
  plant.castShadow = true;
  plant.receiveShadow = true;
  return plant;
}

const STUDS = 72, POSTS = 24;

// a line of light round the fighting ground, studs beyond it and a neon rail along the parapet
export function addRoofLights(sheet) {
  paintRing(sheet, { inner: ARENA_RADIUS + 0.25, outer: ARENA_RADIUS + 0.55, colours: [CYAN], pieces: SEGMENTS, y: LAMP_Y });
  paintRing(sheet, { inner: PARAPET.inner + 0.5, outer: PARAPET.inner + 0.8, colours: [PINK], pieces: SEGMENTS, y: PARAPET.height + 0.02 });
  for (let i = 0; i < STUDS; i++) {
    const from = i / STUDS * FULL;
    addRingPiece(sheet, { inner: ARENA_RADIUS + 2, outer: ARENA_RADIUS + 2.4, from, to: from + 0.006, y: LAMP_Y }, { colour: AMBER });
  }
  for (let i = 0; i < POSTS; i++) {
    const from = i / POSTS * FULL, to = from + 0.012, face = PARAPET.inner - 0.01;
    sheet.quad([locateRound(face, from, 0.25), locateRound(face, to, 0.25), locateRound(face, to, 0.85), locateRound(face, from, 0.85)],
      { colour: i % 2 ? AMBER : CYAN });
  }
}

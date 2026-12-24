// The plan of the city round the tower, as plain data: where the buildings stand and how high, the
// landmarks and the spots of the neon boards. The roof the fight is on is at height 0.

import * as THREE from 'three';
import { createRandom } from '../../sim/random.js';
import { FRONTS, WINDOW_METRES } from './rooftopTextures.js';

export const STREET = -80;                     // metres under the roof
export const BLOCK = 46;                       // metres from street to street
const WIDEST = 32;                             // metres: the widest a building is
const NEAR_RING = 96, NEAR_COUNT = 22;         // the low buildings right under the tower
const GRID_FROM = 128;
export const CITY_EDGE = 470;
const degrees = THREE.MathUtils.degToRad;

// styles, as the fronts are listed: glass, offices, flats
const TINTS = ['#ffffff', '#c9d4ff', '#ffd9d0', '#d8ffe9', '#e8dcff', '#b9b9c8'];
export const CROWNS = [[1.8, 0.2, 1], [0.15, 1.4, 2], [2, 1, 0.2], [0.8, 0.4, 2]];

// where each board stands: bearing from +z towards +x, metres out, height of its foot, width
export const BOARD_SPOTS = [
  { bearing: -19, radius: 134, foot: 7, width: 30 },
  { bearing: 24, radius: 122, foot: 3, width: 24 },
  { bearing: 96, radius: 128, foot: 6, width: 28 },
  { bearing: 158, radius: 140, foot: 10, width: 24 },
  { bearing: -92, radius: 118, foot: 4, width: 22 },
  { bearing: -148, radius: 146, foot: 12, width: 26 },
];

export const TWINS = { x: -34, z: 236 };              // two towers joined high up, the city's own landmark
export const MAST = { x: 190, z: 300, height: 168 };
const LANDMARK_ROOM = 46;

export const pick = (list, random) => list[Math.floor(random() * list.length)];
export const between = (from, to, random) => from + (to - from) * random();
export const onBearing = (bearing, radius) => ({ x: Math.sin(degrees(bearing)) * radius, z: Math.cos(degrees(bearing)) * radius });
const snap = metres => Math.round(metres / WINDOW_METRES.width) * WINDOW_METRES.width;

function createBuilding(x, z, { width, depth, top, bottom = STREET, style }, random) {
  return {
    x, z, width: snap(width), depth: snap(depth), bottom, top, style,
    tint: pick(TINTS, random), crown: top > -14 && random() < 0.28 ? pick(CROWNS, random) : null,
  };
}

// near ones stay low, so the view out is open; further off the skyline climbs
function pickTop(distance, random) {
  if (distance < 160) return between(-46, 8, random);
  const isTower = random() < 0.1;
  if (distance < 270) return between(-22, 30, random) + (isTower ? 24 : 0);
  return between(-10, 44, random) + (isTower ? 45 : 0);
}

// a tall one steps in near the top
function raiseBuilding(building, random) {
  if (building.top < 34) return [building];
  const tier = createBuilding(building.x, building.z, {
    width: building.width * 0.6, depth: building.depth * 0.6, bottom: building.top,
    top: building.top + between(8, 18, random), style: building.style,
  }, random);
  return [{ ...building, crown: null }, tier];
}

function planBlock(x, z, random) {
  const building = createBuilding(x, z, {
    width: between(19, WIDEST, random), depth: between(19, WIDEST, random),
    top: pickTop(Math.hypot(x, z), random), style: Math.floor(random() * FRONTS.length),
  }, random);
  return raiseBuilding(building, random);
}

const isTaken = (x, z, spots) => spots.some(spot => Math.hypot(x - spot.x, z - spot.z) < spot.room);

function listBlocks(reserved, random) {
  const buildings = [];
  const count = Math.floor(CITY_EDGE / BLOCK);
  for (let i = -count; i <= count; i++) {
    for (let j = -count; j <= count; j++) {
      const x = i * BLOCK, z = j * BLOCK;
      const distance = Math.hypot(x, z);
      if (distance < GRID_FROM || distance > CITY_EDGE || isTaken(x, z, reserved)) continue;
      buildings.push(...planBlock(x, z, random));
    }
  }
  return buildings;
}

function listNearRing(random) {
  return Array.from({ length: NEAR_COUNT }, (_, i) => {
    const { x, z } = onBearing((i + between(-0.12, 0.12, random)) / NEAR_COUNT * 360, NEAR_RING + between(-2, 4, random));
    return createBuilding(x, z, {
      width: between(16, 20, random), depth: between(16, 20, random), top: between(-52, -14, random),
      style: Math.floor(random() * FRONTS.length),
    }, random);
  });
}

// each board stands on a building of its own
function listBoardHouses(random) {
  return BOARD_SPOTS.map(({ bearing, radius, foot, width }, i) => {
    const { x, z } = onBearing(bearing, radius + 5);
    return createBuilding(x, z, { width: width * 0.9, depth: width * 0.9, top: foot - 2.5, style: i % FRONTS.length }, random);
  });
}

const listTwins = random => [
  createBuilding(TWINS.x - 15, TWINS.z, { width: 16, depth: 16, top: 78, style: 1 }, random),
  createBuilding(TWINS.x + 15, TWINS.z, { width: 16, depth: 16, top: 64, style: 1 }, random),
  createBuilding(TWINS.x, TWINS.z, { width: 16, depth: 9.6, bottom: 49, top: 57, style: 0 }, random),
];

export function planCity(random = createRandom(17)) {
  const houses = listBoardHouses(random);
  const reserved = [
    ...houses.map(({ x, z }) => ({ x, z, room: 30 })),
    { ...TWINS, room: LANDMARK_ROOM }, { x: MAST.x, z: MAST.z, room: LANDMARK_ROOM },
  ];
  return [...listNearRing(random), ...houses, ...listTwins(random), ...listBlocks(reserved, random)];
}

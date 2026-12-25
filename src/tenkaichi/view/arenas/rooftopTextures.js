// The pictures of the rooftop city, painted in code: the roof's slabs and puddles, the fronts of the
// buildings with their lit windows, the streets far below and the traffic on them.

import { hashSpot, mixColours, paintTexture, readRoughNoise } from './painting.js';

export const ROOF_TILE = 6;        // metres of roof one slab picture covers
export const PUDDLE_TILE = 41;     // metres one puddle picture covers, out of step with the slabs

const SIZE = 512, SLABS = 3, JOINT = 3;
const SLAB = [122, 114, 118], STAIN = [88, 82, 90], GROUT = [46, 42, 52];

const isJoint = (x, y) => x % Math.floor(SIZE / SLABS) < JOINT || y % Math.floor(SIZE / SLABS) < JOINT;

function paintSlabs(x, y) {
  if (isJoint(x, y)) return GROUT;
  const cell = Math.floor(SIZE / SLABS);
  const tone = 0.86 + hashSpot(Math.floor(x / cell), Math.floor(y / cell), 4) * 0.28;
  const stain = Math.max(0, readRoughNoise(x / 64, y / 64, 8, 5) - 0.48) * 1.3;
  const grain = (hashSpot(x, y, 6) - 0.5) * 30;
  return mixColours(SLAB, STAIN, Math.min(1, stain)).map(part => part * tone + grain);
}

const measureHeight = (x, y) => (isJoint(x, y) ? 0 : 1 + readRoughNoise(x / 16, y / 16, 32, 7, 3) * 0.7);

// each is read by four texels of the normal map, so it is measured once
const HEIGHTS = new Float32Array(SIZE * SIZE).fill(NaN);

function readHeight(x, y) {
  const column = (x + SIZE) % SIZE, row = (y + SIZE) % SIZE, at = row * SIZE + column;
  if (Number.isNaN(HEIGHTS[at])) HEIGHTS[at] = measureHeight(column, row);
  return HEIGHTS[at];
}

// a normal map of the slabs: each texel leans away from where they rise
function paintRelief(x, y) {
  const du = readHeight(x + 1, y) - readHeight(x - 1, y), dv = readHeight(x, y + 1) - readHeight(x, y - 1);
  const length = Math.hypot(du, dv, 1.4);
  return [-du, -dv, 1.4].map(part => (part / length * 0.5 + 0.5) * 255);
}

// how wet the roof is at a spot of the puddle picture, u and v counted in pictures
export function measurePuddle(u, v) {
  const patches = readRoughNoise(u * 9, v * 9, 9, 8, 5);
  const share = Math.min(1, Math.max(0, (patches - 0.615) / 0.035));
  return share * share * (3 - 2 * share);
}

const DRY_ROUGHNESS = 220, WET_ROUGHNESS = 42;

function paintPuddles(x, y) {
  const rough = DRY_ROUGHNESS + (WET_ROUGHNESS - DRY_ROUGHNESS) * measurePuddle(x / SIZE, y / SIZE);
  return [rough, rough, rough];
}

const describeSquare = (side, paint) => Object.freeze({ width: side, height: side, paint });

export const ROOF_PICTURES = Object.freeze({
  color: describeSquare(SIZE, paintSlabs), normal: describeSquare(SIZE, paintRelief), roughness: describeSquare(SIZE, paintPuddles),
});

export function paintRoof() {
  const color = paintTexture(ROOF_PICTURES.color);
  const normal = paintTexture(ROOF_PICTURES.normal, { isColour: false });
  const roughness = paintTexture(ROOF_PICTURES.roughness, { isColour: false });
  roughness.repeat.setScalar(ROOF_TILE / PUDDLE_TILE);
  return { color, normal, roughness };
}

// ---------- building fronts ----------

export const WINDOWS = 8;                       // windows across and floors up in one picture
export const WINDOW_METRES = { width: 3.2, height: 3.6 };
const CELL = 32, FRONT = CELL * WINDOWS;
const DARK = [0, 0, 0];
const WARM = [255, 188, 108], PALE = [255, 228, 176], COOL = [178, 214, 255], TV = [104, 140, 255];

// glass from top to bottom between thin frames, a few offices still at work
const curtainWall = {
  wall({ inX, inY, y }) {
    if (inX < 2 || inY < 3) return [30, 36, 52];
    return mixColours([44, 66, 100], [92, 112, 150], (y % FRONT) / FRONT + (inY / CELL) * 0.25);
  },
  light({ inX, inY, column, floor }) {
    if (inX < 3 || inY < 4 || hashSpot(column, floor, 31) > 0.2) return DARK;
    const lamp = hashSpot(column, floor, 32) > 0.5 ? PALE : COOL;
    return lamp.map(part => part * (inY > CELL - 9 ? 0.95 : 0.45));
  },
};

// bands of concrete with a row of windows between, whole stretches of a floor lit at once
const offices = {
  wall({ inX, inY }) {
    if (inY < 11) return [128, 116, 126];
    return inX < 2 ? [70, 66, 80] : [28, 36, 58];
  },
  light({ inX, inY, column, floor }) {
    const isLit = hashSpot(Math.floor(column / 3), floor, 33) < 0.3 && hashSpot(column, floor, 34) > 0.12;
    if (!isLit || inX < 2 || inY < 12) return DARK;
    const lamp = hashSpot(Math.floor(column / 3), floor, 39) > 0.6 ? PALE : COOL;
    return lamp.map(part => part * (inY > CELL - 8 ? 0.62 : 0.34));
  },
};

// flats: small windows in a warm wall, some with their curtains half drawn
const flats = {
  wall({ inX, inY, x, y }) {
    const isWindow = inX >= 8 && inX < 23 && inY >= 7 && inY < 26;
    if (isWindow) return [34, 34, 52];
    const grain = (hashSpot(x, y, 35) - 0.5) * 22;
    return (inY < 3 ? [172, 146, 134] : [140, 90, 80]).map(part => part + grain);
  },
  light({ inX, inY, column, floor }) {
    const isWindow = inX >= 9 && inX < 22 && inY >= 8 && inY < 25;
    if (!isWindow || hashSpot(column, floor, 36) > 0.38) return DARK;
    const pick = hashSpot(column, floor, 37);
    const lamp = pick > 0.93 ? TV : pick > 0.45 ? WARM : PALE;
    const isCurtained = inX - 9 < hashSpot(column, floor, 38) * 9 || inX === 15 || inX === 16;
    return lamp.map(part => part * (isCurtained ? 0.35 : 0.85));
  },
};

// in the order of the styles that the city's plan names
export const FRONTS = Object.freeze([curtainWall, offices, flats]);

const readCell = (x, y) => ({ x, y, inX: x % CELL, inY: y % CELL, column: Math.floor(x / CELL), floor: Math.floor(y / CELL) });

const describeFront = paint => describeSquare(FRONT, (x, y) => paint(readCell(x, y)));
const FRONT_PICTURES = new Map(FRONTS.map(style =>
  [style, Object.freeze({ color: describeFront(style.wall), glow: describeFront(style.light) })]));

export function paintFront(style) {
  const { color, glow } = FRONT_PICTURES.get(style);
  return { color: paintTexture(color), glow: paintTexture(glow) };
}

// ---------- the streets below ----------

const BLOCK = 256, ROAD = 22, PAVEMENT = 6, LAMP_EVERY = 32;
const ASPHALT = [22, 18, 34], KERB = [60, 46, 66], ROOFS = [30, 24, 46], LAMP = [255, 176, 92];

function paintStreetTexel(x, y) {
  const edgeX = Math.min(x, BLOCK - 1 - x), edgeY = Math.min(y, BLOCK - 1 - y);
  const edge = Math.min(edgeX, edgeY), along = edgeX < edgeY ? y : x;
  const lamp = Math.hypot(edge - ROAD - PAVEMENT / 2, (along % LAMP_EVERY) - LAMP_EVERY / 2);
  const ground = edge < ROAD ? ASPHALT : edge < ROAD + PAVEMENT ? KERB : ROOFS;
  const spill = Math.max(0, 1 - lamp / 16) ** 2;
  const yard = edge > ROAD + 14 && hashSpot(x >> 2, y >> 2, 41) > 0.985 ? 0.8 : 0;
  return ground.map((part, i) => part + LAMP[i] * Math.min(1, spill + yard + (lamp < 2.5 ? 1 : 0)));
}

const STREETS = describeSquare(BLOCK, paintStreetTexel);
export const paintStreets = () => paintTexture(STREETS);

const LANE_LENGTH = 256, LANE_WIDTH = 8, CAR_SPACE = 24;

// headlamps with a short smear behind them, one stretch of a lane
function paintCar(x, y) {
  const slot = Math.floor(x / CAR_SPACE), into = x % CAR_SPACE;
  if (hashSpot(slot, 1, 42) > 0.55 || y < 2 || y > 5) return DARK;
  const shine = into < 4 ? 1 : Math.max(0, 0.5 - (into - 4) / 24);
  return [255 * shine, 255 * shine, 255 * shine];
}

const LANE = Object.freeze({ width: LANE_LENGTH, height: LANE_WIDTH, paint: paintCar });
export const paintTraffic = () => paintTexture(LANE);

// Pictures and flat shapes made in code, so that an arena needs no files and no canvas.

import * as THREE from 'three';

const UINT_RANGE = 4294967296;

// a number from 0 up to 1 that is always the same for the same spot and seed
export function hashSpot(x, y, seed = 0) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / UINT_RANGE;
}

const wrap = (value, period) => ((value % period) + period) % period;
const ease = share => share * share * (3 - 2 * share);

// smooth noise that repeats every `period` cells, so that a picture made of it tiles without a seam
function readNoise(x, y, period, seed) {
  const left = Math.floor(x), low = Math.floor(y);
  const across = ease(x - left), up = ease(y - low);
  const x0 = wrap(left, period), x1 = wrap(left + 1, period), y0 = wrap(low, period), y1 = wrap(low + 1, period);
  const bottom = hashSpot(x0, y0, seed) * (1 - across) + hashSpot(x1, y0, seed) * across;
  const top = hashSpot(x0, y1, seed) * (1 - across) + hashSpot(x1, y1, seed) * across;
  return bottom * (1 - up) + top * up;
}

// octaves of noise, each twice as fine and half as strong, from 0 up to 1
export function readRoughNoise(x, y, period, seed, octaves = 4) {
  let sum = 0, strength = 1, total = 0, fine = 1;
  for (let i = 0; i < octaves; i++) {
    sum += readNoise(x * fine, y * fine, period * fine, seed + i) * strength;
    total += strength;
    strength /= 2;
    fine *= 2;
  }
  return sum / total;
}

export const mixColours = (from, to, share) => from.map((part, i) => part + (to[i] - part) * share);

// A picture is { width, height, paint }: paint(x, y) gives [red, green, blue] from 0 to 255 for a
// texel, and y = 0 is the bottom row. Painting is slow and a picture never changes, so its texels are
// kept from the first time on: { pixels, rows }, by picture, with how many rows are done.
const PAINTED = new Map();
const SLICE_MS = 12;    // of painting before the page gets a turn

function findCanvas(picture) {
  if (!PAINTED.has(picture)) PAINTED.set(picture, { pixels: new Uint8Array(picture.width * picture.height * 4), rows: 0 });
  return PAINTED.get(picture);
}

function paintRow({ width, paint }, pixels, y) {
  for (let x = 0; x < width; x++) {
    const at = (y * width + x) * 4;
    const [red, green, blue] = paint(x, y);
    pixels[at] = Math.min(255, red);
    pixels[at + 1] = Math.min(255, green);
    pixels[at + 2] = Math.min(255, blue);
    pixels[at + 3] = 255;
  }
}

// paints on from where it was left, until the picture is done or the time has come
function paintRows(picture, until = Infinity) {
  const canvas = findCanvas(picture);
  while (canvas.rows < picture.height && performance.now() < until) paintRow(picture, canvas.pixels, canvas.rows++);
  return canvas;
}

// a message, not a timer: a window that is not in front slows its timers to one a second
function giveWay() {
  return new Promise(resolve => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      resolve();
    };
    port2.postMessage(null);
  });
}

// paints the pictures ahead of their use, a slice at a time, so that the page goes on meanwhile
export async function paintAhead(pictures) {
  for (const picture of pictures) {
    while (paintRows(picture, performance.now() + SLICE_MS).rows < picture.height) await giveWay();
  }
}

// a new texture of the picture, painting whatever of it is not painted yet
export function paintTexture(picture, { isColour = true } = {}) {
  const { pixels } = paintRows(picture);
  const texture = new THREE.DataTexture(pixels, picture.width, picture.height);
  if (isColour) texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

// Flat four-cornered faces gathered into one geometry, so that they cost one draw call.
export function createSheet() {
  const positions = [], uvs = [], colours = [];

  // corners: four [x, y, z], anticlockwise as seen from the front
  function quad(corners, { uv = [[0, 0], [1, 0], [1, 1], [0, 1]], colour = [1, 1, 1] } = {}) {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      positions.push(...corners[i]);
      uvs.push(...uv[i]);
      colours.push(...colour);
    }
  }

  function build() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
    geometry.computeVertexNormals();
    return geometry;
  }
  return { quad, build };
}

// the spot so far from the middle in the direction of the angle, which turns from +x towards +z
export const locateRound = (radius, angle, y) => [Math.cos(angle) * radius, y, Math.sin(angle) * radius];

// a flat piece of a ring, facing up
export function addRingPiece(sheet, { inner, outer, from, to, y }, look) {
  sheet.quad([locateRound(inner, from, y), locateRound(inner, to, y), locateRound(outer, to, y), locateRound(outer, from, y)], look);
}

// The sky over the river at dusk, painted in code: orange at the horizon through magenta to plum, with
// low clouds. It is only what is seen behind everything; the light still comes from the sky file.

import * as THREE from 'three';

const WIDTH = 1024, HEIGHT = 512;
// as they are to look on screen
const HORIZON = [1, 0.55, 0.28], MIDDLE = [0.62, 0.2, 0.5], TOP = [0.13, 0.08, 0.32], CLOUD = [1, 0.72, 0.55];
const MIDDLE_AT = 0.117, TOP_AT = 0.317;    // how high, as the sine of the angle above the horizon
const CLOUD_FROM = 0.03, CLOUD_TO = 0.45, CLOUD_COVER = 0.62, CLOUD_STRENGTH = 0.7;
const CLOUDS_ROUND = 20, CLOUDS_UP = 13;    // cells of noise once round, and from the horizon to overhead

const mix = (from, to, share) => from.map((value, i) => value + (to[i] - value) * share);
const ease = (from, to, value) => {
  const share = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return share * share * (3 - 2 * share);
};

function hash(x, y) {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

// smooth noise that joins up after `period` cells across
function noise(x, y, period) {
  const left = Math.floor(x), low = Math.floor(y);
  const across = ease(0, 1, x - left), up = ease(0, 1, y - low);
  const corner = (dx, dy) => hash((left + dx) % period, low + dy);
  const lower = corner(0, 0) + (corner(1, 0) - corner(0, 0)) * across;
  const upper = corner(0, 1) + (corner(1, 1) - corner(0, 1)) * across;
  return lower + (upper - lower) * up;
}

function isCloud(turn, height) {
  if (height < CLOUD_FROM || height > CLOUD_TO) return false;
  const x = turn * CLOUDS_ROUND, y = height * CLOUDS_UP;
  const layers = 0.55 * noise(x, y, CLOUDS_ROUND) + 0.3 * noise(x * 2, y * 2, CLOUDS_ROUND * 2)
    + 0.15 * noise(x * 4, y * 4, CLOUDS_ROUND * 4);
  return layers > CLOUD_COVER;
}

// turn: 0 to 1 once round; height: as above
function pickColour(turn, height) {
  const low = mix(HORIZON, MIDDLE, ease(0, MIDDLE_AT, height));
  const clear = mix(low, TOP, ease(MIDDLE_AT, TOP_AT, height));
  return isCloud(turn, height) ? mix(clear, CLOUD, CLOUD_STRENGTH) : clear;
}

// the light that the tone mapping of the tape pass turns into this shade
function unmap(shade) {
  const out = shade ** 2.2;
  const a = 2.43 * out - 2.51, b = 0.59 * out - 0.03, c = 0.14 * out;
  return (-b - Math.sqrt(b * b - 4 * a * c)) / (2 * a);
}

export function paintDuskSky() {
  const texels = new Uint16Array(WIDTH * HEIGHT * 4);
  const one = THREE.DataUtils.toHalfFloat(1);
  for (let row = 0; row < HEIGHT; row++) {
    const height = Math.sin(((row + 0.5) / HEIGHT - 0.5) * Math.PI);
    for (let column = 0; column < WIDTH; column++) {
      const light = pickColour(column / WIDTH, height).map(shade => THREE.DataUtils.toHalfFloat(unmap(shade)));
      texels.set([...light, one], (row * WIDTH + column) * 4);
    }
  }
  const sky = new THREE.DataTexture(texels, WIDTH, HEIGHT, THREE.RGBAFormat, THREE.HalfFloatType);
  sky.mapping = THREE.EquirectangularReflectionMapping;
  sky.magFilter = sky.minFilter = THREE.LinearFilter;
  sky.needsUpdate = true;
  return sky;
}

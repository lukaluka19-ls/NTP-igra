// The sky over the rooftop city, painted in code: the last of the sunset under streaked clouds, the
// first stars and the moon. It is both what is seen and what lights the city.

import * as THREE from 'three';
import { hashSpot, mixColours, paintTexture, readRoughNoise } from './painting.js';

const WIDTH = 2048, HEIGHT = 1024;
const degrees = THREE.MathUtils.degToRad;
const smooth = THREE.MathUtils.smoothstep;

// bearing: from +z towards +x; height: above the horizon
const pointAt = (bearing, height) => new THREE.Vector3(
  Math.sin(bearing) * Math.cos(height), Math.sin(height), Math.cos(bearing) * Math.cos(height));

const SUN_BEARING = degrees(58);
// where the light comes from: higher than the sun that is seen, so that shadows stay short
export const TO_SUN = pointAt(SUN_BEARING, degrees(27));
const SUN_SEEN = pointAt(SUN_BEARING, degrees(5));
const MOON = pointAt(degrees(-42), degrees(19));
const MOON_SHADE = pointAt(degrees(-40.6), degrees(20));

export const HAZE = '#5d4470';

// [height as the sine of the angle, away from the sun, towards it]
const BANDS = [
  [-1, [14, 11, 28], [20, 12, 28]],
  [-0.08, [44, 32, 62], [78, 42, 60]],
  [0, [118, 84, 136], [255, 146, 80]],
  [0.07, [132, 84, 142], [250, 108, 92]],
  [0.18, [82, 66, 136], [160, 78, 130]],
  [0.42, [34, 44, 104], [50, 48, 110]],
  [1, [8, 12, 38], [8, 12, 38]],
];

const SUN_GLOW = [255, 160, 96], SUN_DISC = [255, 232, 190], MOON_DISC = [232, 236, 255];
const CLOUD_SHADE = [58, 40, 86], CLOUD_LIT_AWAY = [150, 104, 156], CLOUD_LIT_TOWARDS = [255, 150, 108];

// The painters below change one colour in place: there are two million texels, so none makes its own.

function blend(colour, towards, share) {
  for (let i = 0; i < 3; i++) colour[i] += (towards[i] - colour[i]) * share;
}

function brighten(colour, light, share = 1) {
  for (let i = 0; i < 3; i++) colour[i] += (light ? light[i] : 1) * share;
}

// the colours of the sky at this height, away from the sun and towards it
function readBand(height) {
  const above = Math.max(0, BANDS.findIndex(([top]) => height <= top));
  const [low, awayLow, sunLow] = BANDS[Math.max(0, above - 1)], [high, awayHigh, sunHigh] = BANDS[above];
  const share = high > low ? (height - low) / (high - low) : 0;
  return { away: mixColours(awayLow, awayHigh, share), towards: mixColours(sunLow, sunHigh, share) };
}

// a flat layer of cloud overhead, which crowds together towards the horizon
function measureCloud({ x, y, z }) {
  if (y <= 0.005 || y >= 0.62) return 0;
  const reach = 1 / (y + 0.12);
  const streaks = readRoughNoise(x * reach * 1.1 + 40, z * reach * 2.6 + 40, 512, 3, 5);
  return smooth(streaks, 0.5, 0.74) * smooth(y, 0.005, 0.05) * (1 - smooth(y, 0.3, 0.62));
}

const cloudColour = [0, 0, 0];

function addCloud(colour, direction, warmth) {
  const cover = measureCloud(direction);
  if (cover === 0) return;
  for (let i = 0; i < 3; i++) cloudColour[i] = CLOUD_LIT_AWAY[i];
  blend(cloudColour, CLOUD_LIT_TOWARDS, warmth);
  blend(cloudColour, CLOUD_SHADE, smooth(direction.y, 0.04, 0.34));
  blend(colour, cloudColour, cover * 0.88);
}

const SUN_RIM = [Math.cos(degrees(1.7)), Math.cos(degrees(1.45))];

function addSun(colour, direction) {
  const facing = direction.dot(SUN_SEEN);
  if (facing <= 0.5) return;
  brighten(colour, SUN_GLOW, facing ** 18 * 0.42 + facing ** 420 * 0.9);
  if (facing > SUN_RIM[0]) blend(colour, SUN_DISC, smooth(facing, ...SUN_RIM));
}

const MOON_RIM = [Math.cos(degrees(1.6)), Math.cos(degrees(1.45))];
const BITE_RIM = [Math.cos(degrees(1.65)), Math.cos(degrees(1.5))];

// a crescent with a soft halo
function addMoon(colour, direction) {
  const facing = direction.dot(MOON);
  if (facing < 0.9) return;
  brighten(colour, null, facing ** 1400 * 40);
  const disc = smooth(facing, ...MOON_RIM);
  if (disc > 0) blend(colour, MOON_DISC, disc * (1 - smooth(direction.dot(MOON_SHADE), ...BITE_RIM) * 0.92));
}

function addStar(colour, direction, x, y) {
  if (direction.y < 0.2 || hashSpot(x, y, 21) > 0.00075) return;
  brighten(colour, null, smooth(direction.y, 0.2, 0.55) * (60 + hashSpot(x, y, 22) * 190));
}

const direction = new THREE.Vector3(), texel = [0, 0, 0];
const SUN_LEVEL = new THREE.Vector2(SUN_SEEN.x, SUN_SEEN.z).normalize();
// each row of the picture, the way three.js reads an equirectangular one
const ROWS = Array.from({ length: HEIGHT }, (_, y) => {
  const height = ((y + 0.5) / HEIGHT - 0.5) * Math.PI;
  return { ...readBand(Math.sin(height)), rise: Math.sin(height), level: Math.cos(height) };
});

function paintSkyTexel(x, y) {
  const { away, towards, rise, level } = ROWS[y];
  const bearing = ((x + 0.5) / WIDTH - 0.5) * Math.PI * 2;
  direction.set(Math.cos(bearing) * level, rise, Math.sin(bearing) * level);
  const warmth = smooth(Math.cos(bearing) * SUN_LEVEL.x + Math.sin(bearing) * SUN_LEVEL.y, -0.3, 1);
  for (let i = 0; i < 3; i++) texel[i] = away[i] + (towards[i] - away[i]) * warmth;
  addStar(texel, direction, x, y);
  addMoon(texel, direction);
  addSun(texel, direction);
  addCloud(texel, direction, warmth);
  return texel;
}

export const SKY = Object.freeze({ width: WIDTH, height: HEIGHT, paint: paintSkyTexel });

export function paintSky() {
  const sky = paintTexture(SKY);
  sky.wrapT = THREE.ClampToEdgeWrapping;
  sky.mapping = THREE.EquirectangularReflectionMapping;
  return sky;
}

// Numbers, vectors and random.

import { D2R } from '../constants/screen.js';

// ---------- math ----------
export const rnd = (min, max) => min + Math.random() * (max - min);
export const clamp = (value, min, max) => value < min ? min : value > max ? max : value;
export const lerpPoint = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const pickRandom = list => list[(Math.random() * list.length) | 0];

// seeded random, so painted scenery looks the same every time
let SEED = 1;
export function seedRandom(seed) { SEED = seed; }

export function seededRandom() {
  let t = (SEED += 0x6D2B79F5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const seededRange = (min, max) => min + seededRandom() * (max - min);

export function dir(degrees) {
  const radians = degrees * D2R;
  return [Math.sin(radians), Math.cos(radians)];
}

export function add(point, direction, length) {
  return [point[0] + direction[0] * length, point[1] + direction[1] * length];
}

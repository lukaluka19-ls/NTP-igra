'use strict';
// Numbers, vectors and random.

// ---------- math ----------
const rnd = (min, max) => min + Math.random() * (max - min);
const clamp = (value, min, max) => value < min ? min : value > max ? max : value;
const lerpPoint = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const pickRandom = list => list[(Math.random() * list.length) | 0];

// seeded random, so painted scenery looks the same every time
let SEED = 1;

function seededRandom() {
  let t = (SEED += 0x6D2B79F5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const seededRange = (min, max) => min + seededRandom() * (max - min);

function dir(degrees) {
  const radians = degrees * D2R;
  return [Math.sin(radians), Math.cos(radians)];
}

function add(point, direction, length) {
  return [point[0] + direction[0] * length, point[1] + direction[1] * length];
}

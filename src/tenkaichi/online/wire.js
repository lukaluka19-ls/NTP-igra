// What a fighter asks for in one tick, as it goes over the network: [x, y, z, flags], in hundredths and bits.
// Your own input goes through it too, so that every copy of the match is given exactly the same.

import { IDLE_INPUT } from '../sim/input.js';

const AXES = Object.freeze(['x', 'y', 'z']);
const FLAGS = Object.freeze(Object.keys(IDLE_INPUT).filter(field => typeof IDLE_INPUT[field] === 'boolean'));
const HELD = Object.freeze(['dash', 'meleeHeld', 'shotHeld', 'charge', 'block']);
const STEPS = 100;

const bitOf = field => 1 << FLAGS.indexOf(field);
const PRESS_BITS = FLAGS.filter(field => !HELD.includes(field)).reduce((bits, field) => bits | bitOf(field), 0);

export const encodeInput = input => [
  ...AXES.map(axis => Math.round(input[axis] * STEPS)),
  FLAGS.reduce((bits, field) => (input[field] ? bits | bitOf(field) : bits), 0),
];

export function decodeInput([x, y, z, bits]) {
  const flags = Object.fromEntries(FLAGS.map(field => [field, (bits & bitOf(field)) !== 0]));
  return { x: x / STEPS, y: y / STEPS, z: z / STEPS, ...flags };
}

export const IDLE_FRAME = Object.freeze(encodeInput(IDLE_INPUT));

// two inputs that go out as one: what is held now, and every press of either
export const mergeFrames = (waiting, next) => [...next.slice(0, 3), next[3] | (waiting[3] & PRESS_BITS)];

const isAxis = value => Number.isInteger(value) && Math.abs(value) <= STEPS;
const isFrame = frame => Array.isArray(frame) && frame.length === 4 && frame.slice(0, 3).every(isAxis) && Number.isInteger(frame[3]);

// what came from another machine: [[tick, frame], ...]
export const readFrames = frames => (Array.isArray(frames) ? frames : [])
  .filter(entry => Array.isArray(entry) && Number.isInteger(entry[0]) && isFrame(entry[1]));

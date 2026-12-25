// The flames round a body that gathers power or has taken it on: two tongues behind it, lines of
// light climbing round it and, near the ground, a ring that beats outwards from its feet.

import { SHAPES } from './billboards.js';

const BEHIND = 0.45;          // metres further from the camera than the body, so that the body stays clear
const CLIMBING = 7;           // lines of light
const CLIMB_TICKS = 46, BEAT_TICKS = 34;
const LOW = 1.4;              // metres above the ground, under which the ring shows
const PALE = Object.freeze([1, 1, 1]);

function drawTongues(quads, x, y, z, size, colour, strength) {
  quads.add(SHAPES.flame, x, y + 1.3 * size, z, 2.5 * size, 3.7 * size, colour, 0.85 * strength, 0, 0.13);
  quads.add(SHAPES.flame, x, y + 1.05 * size, z, 1.5 * size, 2.6 * size, PALE, 0.22 * strength, 0, 0.71);
}

function drawClimbers(quads, { pos }, size, colour, strength, time) {
  for (let k = 0; k < CLIMBING; k++) {
    const rise = (time + k * 19) % CLIMB_TICKS / CLIMB_TICKS, angle = k * 2.4 + time * 0.03;
    const out = (0.75 - rise * 0.3) * size;
    const line = quads.add(SHAPES.streak, pos.x + Math.cos(angle) * out, pos.y + rise * 3 * size, pos.z + Math.sin(angle) * out,
      0.07, 0.75 * size, colour, (1 - rise) * strength);
    quads.aim(line, 0, 1, 0);
  }
}

function drawBeat(quads, { pos }, colour, strength, time) {
  if (pos.y > LOW) return;
  for (let k = 0; k < 2; k++) {
    const beat = (time + k * BEAT_TICKS / 2) % BEAT_TICKS / BEAT_TICKS;
    const across = 1.2 + beat * 3;
    quads.add(SHAPES.groundRing, pos.x, 0.05, pos.z, across, across, colour, (1 - beat) * 0.75 * strength, 0, 0.28);
  }
}

// colour: [red, green, blue]; strength: from 0 to 1; eye: where the camera is; time: sim ticks.
// still: reduced motion is asked for, so the flames stand and nothing climbs or beats
export function drawAuraFlames(quads, fighter, colour, strength, eye, time, still) {
  const { pos, boost } = fighter;
  const size = Math.min(1.15, boost?.size ?? 1);
  const awayX = pos.x - eye.x, awayZ = pos.z - eye.z;
  const length = Math.hypot(awayX, awayZ) || 1;
  drawTongues(quads, pos.x + awayX / length * BEHIND, pos.y, pos.z + awayZ / length * BEHIND, size, colour, strength);
  if (still) return;
  drawClimbers(quads, fighter, size, colour, strength, time);
  drawBeat(quads, fighter, colour, strength, time);
}

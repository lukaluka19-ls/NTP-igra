// Bursts of sparks where something happens: a flash and a spray, from a fixed pool in which the
// oldest spark makes room for the newest.

import { createRandom } from '../../sim/random.js';
import { isBigShot } from '../../sim/shots.js';

export const SPARK_CAPACITY = 384;

// count and speed (metres a tick) of the spray, life in ticks, size and flash in metres across.
// rise: metres a tick the sparks gain each tick; less than none lets them fall
const burst = changes => Object.freeze({ count: 12, speed: 0.1, life: 18, size: 0.16, flash: 0, rise: -0.003, ...changes });

export const BURSTS = Object.freeze({
  hit: burst({ colour: [1, 0.72, 0.2], count: 14, speed: 0.12, flash: 0.9 }),
  blocked: burst({ colour: [0.4, 0.65, 1], count: 10, life: 14, flash: 0.7 }),
  perfect: burst({ colour: [0.3, 1, 1], count: 28, speed: 0.2, life: 22, flash: 1.4 }),
  launched: burst({ colour: [1, 0.5, 0.1], count: 30, speed: 0.22, life: 26, size: 0.22, flash: 1.5 }),
  guardBroken: burst({ colour: [0.8, 0.3, 1], count: 36, speed: 0.18, life: 30, size: 0.2, flash: 1.4 }),
  ko: burst({ colour: [1, 0.25, 0.1], count: 60, speed: 0.25, life: 45, size: 0.25, flash: 1.8 }),
  shot: burst({ colour: [0.5, 0.8, 1], count: 6, speed: 0.06, life: 12, flash: 0.6 }),
  fizzle: burst({ colour: [0.5, 0.8, 1], count: 14, flash: 0.9 }),
  punted: burst({ colour: [1, 1, 1], count: 8, life: 12, flash: 0.7 }),
  bigFizzle: burst({ colour: [0.5, 0.8, 1], count: 40, speed: 0.22, life: 30, size: 0.3, flash: 2.2 }),
  rockBroken: burst({ colour: [0.75, 0.65, 0.5], count: 40, speed: 0.2, life: 36, size: 0.45, flash: 1.5, rise: -0.004 }),
  powerUp: burst({ colour: [1, 0.55, 0.15], count: 40, speed: 0.1, life: 40, flash: 1.6, rise: 0.002 }),
  replied: burst({ colour: [0.55, 1, 0.75], count: 26, speed: 0.16, life: 22, flash: 1.3 }),
  vanished: burst({ colour: [0.82, 0.55, 1], count: 16, speed: 0.08, life: 18, flash: 0.9 }),
  blasted: burst({ colour: [1, 0.7, 0.25], count: 34, speed: 0.2, life: 24, size: 0.24, flash: 1.6 }),
  throwBroke: burst({ colour: [1, 1, 1], count: 20, speed: 0.16, life: 18, flash: 1 }),
  overtime: burst({ colour: [0.93, 0.95, 1], count: 30, speed: 0.07, life: 36, flash: 1.2, rise: 0.003 }),
  clash: burst({ colour: [1, 1, 1], count: 44, speed: 0.24, life: 28, size: 0.24, flash: 2 }),
  healed: burst({ colour: [0.3, 1, 0.45], count: 30, speed: 0.05, life: 45, rise: 0.002 }),
});

export const pickBurst = ({ type, name }) => BURSTS[type === 'fizzle' && isBigShot(name) ? 'bigFizzle' : type];

const FLASH_LIFE = 8;

export function createSparks(random = createRandom(11)) {
  const spots = new Float32Array(SPARK_CAPACITY * 3), speeds = new Float32Array(SPARK_CAPACITY * 3);
  const ages = new Float32Array(SPARK_CAPACITY), lives = new Float32Array(SPARK_CAPACITY);
  const styles = new Array(SPARK_CAPACITY).fill(null);
  const isFlash = new Uint8Array(SPARK_CAPACITY);
  let next = 0;

  // element by element, so that a hit makes no arrays
  function put(into, i, x, y, z) {
    into[i * 3] = x;
    into[i * 3 + 1] = y;
    into[i * 3 + 2] = z;
  }

  function claim(at, style, life, flash) {
    const i = next;
    next = (next + 1) % SPARK_CAPACITY;
    put(spots, i, at.x, at.y, at.z);
    put(speeds, i, 0, 0, 0);
    ages[i] = 0;
    lives[i] = life;
    styles[i] = style;
    isFlash[i] = flash ? 1 : 0;
    return i;
  }

  // any way at all, some faster than others
  function fling(i, speed) {
    const around = random() * Math.PI * 2, up = random() * 2 - 1, pace = speed * (0.3 + 0.7 * random());
    const level = Math.sqrt(1 - up * up);
    put(speeds, i, Math.cos(around) * level * pace, up * pace, Math.sin(around) * level * pace);
  }

  function burstAt(at, style) {
    if (style.flash) claim(at, style, FLASH_LIFE, true);
    for (let k = 0; k < style.count; k++) fling(claim(at, style, style.life * (0.6 + 0.4 * random()), false), style.speed);
  }

  function moveSpark(i, ticks) {
    ages[i] += ticks;
    if (!isFlash[i]) speeds[i * 3 + 1] += styles[i].rise * ticks;
    for (let axis = i * 3; axis < i * 3 + 3; axis++) spots[axis] += speeds[axis] * ticks;
  }

  const isAlive = i => ages[i] < lives[i];

  function drawSpark(glows, i) {
    const left = 1 - ages[i] / lives[i];
    const { colour, flash, size } = styles[i];
    const metres = isFlash[i] ? flash * (1.4 - left * 0.6) : size * (0.4 + 0.6 * left);
    glows.add(spots[i * 3], spots[i * 3 + 1], spots[i * 3 + 2], colour, metres, isFlash[i] ? left * 0.8 : left);
  }

  // ticks: how many sim ticks passed since the last drawing
  function draw(glows, ticks) {
    for (let i = 0; i < SPARK_CAPACITY; i++) {
      if (!isAlive(i)) continue;
      moveSpark(i, ticks);
      if (isAlive(i)) drawSpark(glows, i);
    }
  }

  function clear() { lives.fill(0); }

  return { burstAt, draw, clear };
}

// What a blow or a hard landing leaves in the air and on the ground for a moment: shock rings, lines
// flying out, dust and scorch marks. A fixed pool in which the oldest makes room for the newest.

import { createRandom } from '../../sim/random.js';
import { SHAPES } from './billboards.js';

export const IMPACT_CAPACITY = 192;

const GROUND = 0.04;               // metres: just clear of the ground, where flat marks lie
const DUSTY_HEIGHT = 2;            // metres above the ground, under which a blow stirs up dust

const GOLD = Object.freeze([1, 0.82, 0.35]), BLUE = Object.freeze([0.45, 0.7, 1]), CYAN = Object.freeze([0.35, 1, 1]);
const ORANGE = Object.freeze([1, 0.55, 0.15]), VIOLET = Object.freeze([0.82, 0.4, 1]), RED = Object.freeze([1, 0.3, 0.12]);
const WHITE = Object.freeze([1, 0.97, 0.9]), SOOT = Object.freeze([0.12, 0.09, 0.07]);
const PALE_DUST = Object.freeze([0.66, 0.62, 0.55]);
const PALE_GREEN = Object.freeze([0.55, 1, 0.75]);

// from, to: metres across as it appears and as it goes; delay: ticks before it appears
const ring = (colour, from, to, life, delay = 0) => Object.freeze({ colour, from, to, life, delay });
// speed: metres a tick; length: metres
const lines = (colour, count, speed, length, life) => Object.freeze({ colour, count, speed, length, life });

// what each thing that happens to a body throws up round it
export const RECIPES = Object.freeze({
  hit: { rings: [ring(GOLD, 0.4, 1.7, 11)], lines: lines(GOLD, 7, 0.14, 0.7, 10) },
  blocked: { rings: [ring(BLUE, 0.5, 1.5, 12)] },
  perfect: { rings: [ring(CYAN, 0.4, 2.6, 16), ring(WHITE, 0.3, 1.6, 14, 4)], lines: lines(CYAN, 12, 0.2, 1, 14) },
  launched: { rings: [ring(ORANGE, 0.5, 3.2, 17), ring(WHITE, 0.3, 1.9, 13, 3)], lines: lines(ORANGE, 14, 0.28, 1.4, 14) },
  guardBroken: { rings: [ring(VIOLET, 0.5, 3, 20), ring(WHITE, 0.4, 1.8, 14, 4)], lines: lines(VIOLET, 14, 0.2, 1.1, 16) },
  replied: { rings: [ring(PALE_GREEN, 0.4, 2.4, 16)] },
  vanished: { rings: [ring(VIOLET, 1.8, 0.3, 12)] },    // closes in, where they were and where they are
  blasted: { rings: [ring(ORANGE, 0.4, 3, 16), ring(WHITE, 0.3, 2, 12, 3)], lines: lines(GOLD, 12, 0.24, 1.2, 14) },
  throwBroke: { rings: [ring(WHITE, 0.4, 2.8, 16)], lines: lines(WHITE, 10, 0.2, 1, 12) },
  overtime: { rings: [ring(WHITE, 0.5, 3, 22)] },
  clash: { rings: [ring(WHITE, 0.8, 4.5, 20), ring(GOLD, 0.5, 3, 24, 6)], lines: lines(GOLD, 14, 0.24, 1.3, 16) },
  ko: {
    rings: [ring(WHITE, 0.6, 7, 26), ring(RED, 0.5, 5, 30, 6), ring(ORANGE, 0.4, 3, 24, 12)],
    lines: lines(RED, 22, 0.34, 2, 20),
  },
});

// how much of each shape's opacity is left, and how it grows, over its life; band: of a ring, the share
// of its radius the band is wide as it appears, thinning to a third of that
const STYLES = Object.freeze({
  ring: { shape: SHAPES.ring, fade: 1.4, band: 0.24 },
  groundRing: { shape: SHAPES.groundRing, fade: 1.3, band: 0.36 },
  puff: { shape: SHAPES.puff, fade: 1.2, drag: 0.9 },
  streak: { shape: SHAPES.streak, fade: 1, drag: 0.92 },
  scorch: { shape: SHAPES.scorch, fade: 0.5 },
});

const easeOut = share => 1 - (1 - share) ** 3;

// dust: the colour of what lies on the arena's ground
export function createImpacts({ dust = PALE_DUST } = {}, random = createRandom(23)) {
  const spots = new Float32Array(IMPACT_CAPACITY * 3), speeds = new Float32Array(IMPACT_CAPACITY * 3);
  const ages = new Float32Array(IMPACT_CAPACITY), lives = new Float32Array(IMPACT_CAPACITY);
  const froms = new Float32Array(IMPACT_CAPACITY), tos = new Float32Array(IMPACT_CAPACITY);
  const opacities = new Float32Array(IMPACT_CAPACITY), seeds = new Float32Array(IMPACT_CAPACITY);
  const styles = new Array(IMPACT_CAPACITY).fill(null), colours = new Array(IMPACT_CAPACITY).fill(null);
  let next = 0;

  function put(into, i, x, y, z) {
    into[i * 3] = x;
    into[i * 3 + 1] = y;
    into[i * 3 + 2] = z;
  }

  // element by element, so that a hit makes no arrays
  function claim(style, colour, x, y, z, from, to, life, opacity = 1) {
    const i = next;
    next = (next + 1) % IMPACT_CAPACITY;
    put(spots, i, x, y, z);
    put(speeds, i, 0, 0, 0);
    styles[i] = style;
    colours[i] = colour;
    froms[i] = from;
    tos[i] = to;
    lives[i] = life;
    ages[i] = 0;
    opacities[i] = opacity;
    seeds[i] = random();
    return i;
  }

  function spawnRing({ colour, from, to, life, delay }, { x, y, z }) {
    ages[claim(STYLES.ring, colour, x, y, z, from, to, life, 0.85)] = -delay;
  }

  const spawnGroundRing = (colour, x, z, from, to, life, opacity = 1) =>
    claim(STYLES.groundRing, colour, x, GROUND, z, from, to, life, opacity);

  // lines flying out every way from a spot
  function spawnLines({ colour, count, speed, length, life }, { x, y, z }) {
    for (let k = 0; k < count; k++) {
      const around = random() * Math.PI * 2, up = random() * 2 - 1, level = Math.sqrt(1 - up * up);
      const pace = speed * (0.5 + 0.5 * random());
      const i = claim(STYLES.streak, colour, x, y, z, 0.12, length * (0.6 + 0.4 * random()), life);
      put(speeds, i, Math.cos(around) * level * pace, up * pace, Math.sin(around) * level * pace);
    }
  }

  // one line left standing in the air, as a body rushes past it
  function spawnSpeedLine(colour, x, y, z, vx, vy, vz, length) {
    const i = claim(STYLES.streak, colour, x, y, z, 0.09, length, 10, 0.9);
    put(speeds, i, vx * 0.02, vy * 0.02, vz * 0.02);
  }

  // one puff of dust, drifting the way it is given
  function spawnPuff(x, y, z, vx, vz, size, life, opacity = 0.6) {
    const i = claim(STYLES.puff, dust, x, y, z, size * 0.45, size, life, opacity);
    put(speeds, i, vx, 0.008 + 0.01 * random(), vz);
  }

  // dust thrown outwards from a spot on the ground
  function spawnDust(x, z, count, speed, size) {
    const start = random() * Math.PI * 2;
    for (let k = 0; k < count; k++) {
      const angle = start + k / count * Math.PI * 2 + random() * 0.4, pace = speed * (0.6 + 0.6 * random());
      const cos = Math.cos(angle), sin = Math.sin(angle);
      spawnPuff(x + cos * 0.3, 0.25, z + sin * 0.3, cos * pace, sin * pace, size * (0.7 + 0.6 * random()), 30 + random() * 18);
    }
  }

  // a body flung into the ground
  function crash(x, z) {
    spawnGroundRing(WHITE, x, z, 1, 8, 22, 0.8);
    spawnGroundRing(dust, x, z, 0.6, 5, 30);
    spawnDust(x, z, 16, 0.2, 2.2);
    claim(STYLES.scorch, SOOT, x, GROUND * 0.6, z, 1.8, 2.6, 260, 0.45);
  }

  // What a cue of the fight throws up. at: where it shows, nudged towards the camera for one on a body
  function react(cue, at) {
    if (cue.type === 'crashed' && cue.ground === 0) crash(cue.pos.x, cue.pos.z);
    if (cue.type === 'landed') spawnDust(cue.pos.x, cue.pos.z, 7, 0.09, 1.1);
    if (cue.type === 'tookOff') spawnDust(cue.pos.x, cue.pos.z, 6, 0.1, 1);
    const recipe = RECIPES[cue.type];
    if (!recipe) return;
    recipe.rings.forEach(one => spawnRing(one, at));
    if (recipe.lines) spawnLines(recipe.lines, at);
    if ((cue.type === 'launched' || cue.type === 'ko') && cue.pos.y < DUSTY_HEIGHT) spawnDust(cue.pos.x, cue.pos.z, 10, 0.16, 1.5);
  }

  // a big rock coming apart
  function shatter({ pos, radius }) {
    spawnGroundRing(dust, pos.x, pos.z, radius, radius * 3.4, 32);
    spawnDust(pos.x, pos.z, 14, 0.16, radius * 0.9);
  }

  function moveOne(i, ticks) {
    ages[i] += ticks;
    if (ages[i] <= 0) return;
    const drag = (styles[i].drag ?? 1) ** ticks;
    for (let axis = i * 3; axis < i * 3 + 3; axis++) {
      spots[axis] += speeds[axis] * ticks;
      speeds[axis] *= drag;
    }
  }

  function drawOne(quads, i) {
    const share = Math.max(0, ages[i] / lives[i]);
    const { shape, fade, band } = styles[i];
    const opacity = opacities[i] * (1 - share) ** fade;
    const size = froms[i] + (tos[i] - froms[i]) * easeOut(share);
    const x = spots[i * 3], y = spots[i * 3 + 1], z = spots[i * 3 + 2];
    if (shape !== SHAPES.streak) {
      // a ring has no use for a seed, and takes the width of its band in its place
      const last = band ? band * (1 - share * 0.67) : seeds[i];
      quads.add(shape, x, y, z, size, size, colours[i], opacity, seeds[i] * 6, last);
      return;
    }
    const length = tos[i] * (1 - share * 0.5);
    quads.aim(quads.add(shape, x, y, z, froms[i], length, colours[i], opacity), speeds[i * 3], speeds[i * 3 + 1], speeds[i * 3 + 2]);
  }

  // ticks: how many sim ticks passed since the last drawing
  function draw(quads, ticks) {
    for (let i = 0; i < IMPACT_CAPACITY; i++) {
      if (ages[i] >= lives[i]) continue;
      moveOne(i, ticks);
      if (ages[i] >= 0 && ages[i] < lives[i]) drawOne(quads, i);
    }
  }

  function clear() { lives.fill(0); }

  return { react, shatter, spawnPuff, spawnSpeedLine, draw, clear };
}

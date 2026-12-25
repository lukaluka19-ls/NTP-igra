// What a fighter's own motion stirs up, tick by tick: lines of speed in a dash or a chase, dust
// dragged along the ground and dust rising round one who gathers power standing on it.

import { createRandom } from '../../sim/random.js';

const SKIMMING = 1.2;              // metres above the ground, under which a dash drags dust
const DRAG_EVERY = 3, SWIRL_EVERY = 5;     // ticks
const AHEAD = 4;                   // ticks of flight ahead of the body, where the lines appear
const SPREAD = 1.7;                // metres round its path
const LINE = Object.freeze([0.85, 0.92, 1]);

const isRushing = ({ state }) => state === 'dash' || state === 'chase';

// whether a tick that is a multiple of `every` has passed in the last `ticks` up to `time`
const isDue = (time, ticks, every) => Math.floor(time / every) !== Math.floor((time - ticks) / every);

export function createWake(impacts, random = createRandom(31)) {
  const offset = () => (random() - 0.5) * 2 * SPREAD;

  function throwSpeedLine({ pos, vel }) {
    impacts.spawnSpeedLine(LINE,
      pos.x + vel.x * AHEAD + offset(), Math.max(0.2, pos.y + 1 + vel.y * AHEAD + offset()), pos.z + vel.z * AHEAD + offset(),
      vel.x, vel.y, vel.z, 2.2 + random() * 1.6);
  }

  function dragDust({ pos, vel }) {
    impacts.spawnPuff(pos.x - vel.x * 2 + offset() / 4, 0.3, pos.z - vel.z * 2 + offset() / 4,
      -vel.x * 0.08, -vel.z * 0.08, 1.3, 30, 0.5);
  }

  function swirlDust({ pos }) {
    const angle = random() * Math.PI * 2, cos = Math.cos(angle), sin = Math.sin(angle);
    impacts.spawnPuff(pos.x + cos * 0.9, 0.2, pos.z + sin * 0.9, cos * 0.05 - sin * 0.03, sin * 0.05 + cos * 0.03, 0.9, 34, 0.45);
  }

  // time: sim ticks so far; ticks: since the last drawing; still: reduced motion is asked for
  function stir(fighter, time, ticks, still) {
    if (ticks === 0) return;
    const isLow = fighter.pos.y < SKIMMING;
    if (isRushing(fighter)) {
      if (!still) throwSpeedLine(fighter);
      if (isLow && isDue(time, ticks, DRAG_EVERY)) dragDust(fighter);
    }
    if (fighter.state === 'charge' && isLow && isDue(time, ticks, SWIRL_EVERY)) swirlDust(fighter);
  }
  return { stir };
}

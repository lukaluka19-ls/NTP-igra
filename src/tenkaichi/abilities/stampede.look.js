// What the two animals of the supers share: how much of one there is to see, which way it and its
// rider head, where its parts are, the swing of its legs and the dust it kicks up. An animal is built
// round the spot on the ground under its rider, +z the way it goes.

const GROW_TICKS = 8, SHRINK_TICKS = 8;
const DUST = Object.freeze([0.62, 0.5, 0.34]);
const DUSTY_BELOW = 0.4;              // metres: higher up there is no ground to kick
const PUFFS = 7, PUFF_EVERY = 4;      // ticks between two
const STILL = Object.freeze({ yaw: 0, pitch: 0 });

const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));

// from 0 to 1: it grows out of nothing as it appears, and is gone again by the end of the halt
export function measurePresence({ stateTicks, ability }, { appearAt, restTicks }) {
  if (stateTicks < appearAt) return 0;
  const grown = Math.min(1, (stateTicks - appearAt + 1) / GROW_TICKS);
  if (ability.phase !== 'halt') return grown;
  const left = ability.since + restTicks - stateTicks;
  return Math.min(grown, Math.max(0, left / SHRINK_TICKS));
}

// the way of the run, which the rider's own facing leaves once they have gone by the other one
const findWayYaw = ({ yaw, ability }) => (ability.way ? Math.atan2(ability.way.x, ability.way.z) : yaw);

// what turns the rider to the way of the animal, and back again as it goes
export function turnWithAnimal(fighter, times) {
  if (!fighter.ability.way) return STILL;
  const share = measurePresence(fighter, times);
  return { yaw: wrap(findWayYaw(fighter) - fighter.yaw) * share, pitch: 0 };
}

// places an animal under its rider: place(pool, [x, y, z] of the part from the spot under the rider, pitch)
export function createStand(fighter, size) {
  const yaw = findWayYaw(fighter), sine = Math.sin(yaw), cosine = Math.cos(yaw);
  const { pos } = fighter;
  return function place(pool, [x, y, z], pitch = 0) {
    pool.place(pos.x + (x * cosine + z * sine) * size, pos.y + y * size, pos.z + (z * cosine - x * sine) * size,
      pitch, yaw, 0, size);
  };
}

// how fast the legs are going: from 0, standing, to 1 at the speed of the run
export const measureStride = ({ vel }, topSpeed) => Math.min(1, Math.hypot(vel.x, vel.y, vel.z) / topSpeed);

// puffs of dust left behind along the ground
export function drawDust(glows, fighter, behind) {
  const { pos, stateTicks } = fighter;
  if (pos.y > DUSTY_BELOW) return;
  const yaw = findWayYaw(fighter);
  for (let k = 0; k < PUFFS; k++) {
    const age = (stateTicks + k * PUFF_EVERY) % (PUFFS * PUFF_EVERY) / (PUFFS * PUFF_EVERY);
    const back = behind + age * 2.5, side = (k % 2 ? 1 : -1) * (0.2 + age * 0.6);
    glows.add(pos.x - Math.sin(yaw) * back - Math.cos(yaw) * side, pos.y + 0.15 + age * 0.5,
      pos.z - Math.cos(yaw) * back + Math.sin(yaw) * side, DUST, 0.5 + age * 0.9, 0.55 * (1 - age));
  }
}

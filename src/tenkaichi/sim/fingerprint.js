// A number that two copies of a match share only while they have come out the same.

const readPoint = ({ x, y, z }) => [x, y, z];

const readFighter = ({ target, pos, vel, yaw, state, stateTicks, action, health, energy, guard, combo, chases }) =>
  [target, readPoint(pos), readPoint(vel), yaw, state, stateTicks, action, health, energy, guard, combo.hits, combo.damage, chases];

function hash(text) {
  let value = 0x811c9dc5;    // FNV-1a
  for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 0x01000193);
  return value >>> 0;
}

export const takeFingerprint = ({ tick, fighters, shots, things, arena, timeLeft }) => hash(JSON.stringify([
  tick, timeLeft, fighters.map(readFighter), shots.map(({ name, owner, pos }) => [name, owner, readPoint(pos)]),
  things.map(({ key, owner, age }) => [key, owner, age]), arena.rocks.map(rock => rock.health),
]));

// The whole 3D fight as plain data, moved on one 1/60 s tick at a time.

import { accelerate, face, fly, isDashing, localizeVelocity, separate, storeVelocity } from './movement.js';
import { ARENA_RADIUS, CEILING, START_GAP } from './tuning.js';

export function createMatch({ keys, seed, arena = { radius: ARENA_RADIUS, ceiling: CEILING } }) {
  const [firstKey, secondKey] = keys;
  const first = createFighter(firstKey, -START_GAP / 2, 0);
  const second = createFighter(secondKey, START_GAP / 2, Math.PI);
  return { tick: 0, seed, arena: { radius: arena.radius, ceiling: arena.ceiling }, fighters: [first, second] };
}

function createFighter(key, z, yaw) {
  return { key, pos: { x: 0, y: 0, z }, vel: { x: 0, y: 0, z: 0 }, yaw, state: 'idle', stateTicks: 0 };
}

export function step(match, [firstInput, secondInput]) {
  const [first, second] = match.fighters;
  const firstVelocity = accelerate(localizeVelocity(first), firstInput);
  const secondVelocity = accelerate(localizeVelocity(second), secondInput);

  // one after the other: each circles where the other is now, so the gap holds when both circle
  fly(first, second, firstVelocity, match.arena);
  fly(second, first, secondVelocity, match.arena);
  separate(first, second, match.arena);

  face(first, second);
  face(second, first);
  storeVelocity(first, firstVelocity);
  storeVelocity(second, secondVelocity);
  updateState(first, firstInput);
  updateState(second, secondInput);
  match.tick++;
}

function updateState(fighter, input) {
  const state = pickState(fighter, input);
  fighter.stateTicks = state === fighter.state ? fighter.stateTicks + 1 : 0;
  fighter.state = state;
}

function pickState({ pos, vel }, input) {
  if (isDashing(input)) return 'dash';
  const isMoving = Math.hypot(vel.x, vel.y, vel.z) > 0;
  if (pos.y > 0) return isMoving ? 'fly' : 'hover';
  return isMoving ? 'run' : 'idle';
}

// A fighter's body is an upright capsule standing on their feet. Two of them are as far apart as
// the spines inside them are. y is up and yaw 0 faces +z, so at yaw 0 a fighter's right is -x.

import { BODY_HEIGHT, BODY_RADIUS, CHEST_HEIGHT } from './tuning.js';

export const MIN_GAP = 2 * BODY_RADIUS;     // between the spines of two bodies that touch
const SPINE = BODY_HEIGHT - MIN_GAP;
const SAME_SPOT = 1e-6;

export const aheadOf = yaw => ({ x: Math.sin(yaw), z: Math.cos(yaw) });
export const rightOf = yaw => ({ x: -Math.cos(yaw), z: Math.sin(yaw) });

export const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;

// the unit vector `way` swung towards `wanted` by at most `turn` radians, or null when wanted lies
// behind: what has gone by does not come round again
export function swing(way, wanted, turn) {
  const cos = Math.min(1, dot(way, wanted));
  if (cos < 0) return null;
  if (Math.acos(cos) <= turn) return wanted;
  const side = Math.sin(Math.acos(cos));
  const keep = Math.cos(turn), lean = Math.sin(turn) / side;
  const swung = axis => way[axis] * keep + (wanted[axis] - way[axis] * cos) * lean;
  return { x: swung('x'), y: swung('y'), z: swung('z') };
}

// from a point to the nearest point of the spine
export function measureFromSpine({ pos }, point) {
  const low = pos.y + BODY_RADIUS;
  const x = pos.x - point.x, z = pos.z - point.z;
  const y = Math.min(Math.max(point.y, low), low + SPINE) - point.y;
  return { x, y, z, gap: Math.hypot(x, y, z) };
}

export const chestOf = ({ pos }) => ({ x: pos.x, y: pos.y + CHEST_HEIGHT, z: pos.z });

// the way from one spine to the nearest point of the other, and how far it is
export function measureGap(from, to) {
  const x = to.pos.x - from.pos.x, z = to.pos.z - from.pos.z;
  const rise = to.pos.y - from.pos.y;
  const y = Math.sign(rise) * Math.max(0, Math.abs(rise) - SPINE);    // none while they are level enough
  const gap = Math.hypot(x, y, z);
  // fighters on the very same spot part along the way the first one faces
  if (gap < SAME_SPOT) return { gap, direction: { ...aheadOf(from.yaw), y: 0 } };
  return { gap, direction: { x: x / gap, y: y / gap, z: z / gap } };
}

// between the surfaces of two bodies: nothing while they touch
export const measureReach = (from, to) => measureGap(from, to).gap - MIN_GAP;

// someone straight above or below counts as in front
export function isInFront(fighter, other) {
  const x = other.pos.x - fighter.pos.x, z = other.pos.z - fighter.pos.z;
  const ahead = aheadOf(fighter.yaw);
  return Math.hypot(x, z) < BODY_RADIUS || x * ahead.x + z * ahead.z >= 0;
}

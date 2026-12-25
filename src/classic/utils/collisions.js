// Hit geometry.

import { clamp } from '../../shared/utils/math.js';

function distanceToSegment([x, y], [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay, length = dx * dx + dy * dy;
  const t = length ? clamp(((x - ax) * dx + (y - ay) * dy) / length, 0, 1) : 0;
  return Math.hypot(x - ax - dx * t, y - ay - dy * t);
}

const side = (a, b, p) => Math.sign((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
const cross = (p, q) => side(p.a, p.b, q.a) * side(p.a, p.b, q.b) < 0 && side(q.a, q.b, p.a) * side(q.a, q.b, p.b) < 0;

// two capsules { a, b, r }: a line with a thickness, or a circle when a and b are the same point
export function capsulesTouch(p, q) {
  if (cross(p, q)) return true;
  const gap = Math.min(distanceToSegment(p.a, q.a, q.b), distanceToSegment(p.b, q.a, q.b), distanceToSegment(q.a, p.a, p.b), distanceToSegment(q.b, p.a, p.b));
  return gap <= p.r + q.r;
}

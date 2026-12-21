// Hit geometry.

import { clamp } from './math.js';

export function circleHitsBox(point, radius, box) {
  const x = clamp(point[0], box.x0, box.x1), y = clamp(point[1], box.y0, box.y1);
  return (point[0] - x) ** 2 + (point[1] - y) ** 2 <= radius * radius;
}

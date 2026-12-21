// Where the body parts are on the stage.

import { L } from '../../constants/poses.js';
import { skeleton } from './skeleton.js';

export const geometryMethods = {
  computeSkeleton() { this.sk = skeleton(this.pose); },
  limbWorld(name) { return this.toWorld(this.sk[name]); },
  toWorld(p) {
    const s = this.scale, x = p[0] * this.facing * s, y = p[1] * s;
    const cos = Math.cos(this.rot), sin = Math.sin(this.rot);
    return [this.x + x * cos - y * sin, this.y - this.lift + x * sin + y * cos];
  },
  hurtbox() {
    const sk = this.sk, head = sk.head;
    const points = [sk.hip, sk.sh, sk.fElb, sk.rElb, sk.fKnee, sk.rKnee, sk.fAnk, sk.rAnk,
      [head[0], head[1] - L.HRY], [head[0] + L.HRX * 0.8, head[1]], [head[0] - L.HRX * 0.8, head[1]]];
    const world = points.map(p => this.toWorld(p));
    const xs = world.map(p => p[0]), ys = world.map(p => p[1]);
    return { x0: Math.min(...xs) - 12, y0: Math.min(...ys) - 6, x1: Math.max(...xs) + 12, y1: Math.max(...ys) + 6 };
  },
};

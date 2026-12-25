// Where the body parts are on the stage.

import { L } from '../../constants/poses.js';
import { BOOSTS } from '../../constants/fighter.js';
import { skeleton } from './skeleton.js';

// what can be hit: [from joint, to joint, radius]
const BODY_PARTS = [
  ['head', 'head', 32], ['hip', 'sh', 28],
  ['sh', 'fElb', 13], ['fElb', 'fHand', 14], ['rSh', 'rElb', 13], ['rElb', 'rHand', 14],
  ['hip', 'fKnee', 18], ['fKnee', 'fAnk', 14], ['fAnk', 'fToe', 11],
  ['hip', 'rKnee', 18], ['rKnee', 'rAnk', 14], ['rAnk', 'rToe', 11],
];
const ELBOW_OF = { fHand: 'fElb', rHand: 'rElb' };

export const geometryMethods = {
  // a power-up that only looks bigger (looksOnly, Neven's rage) keeps hit boxes and reach at normal size
  hitScale() {
    return this.buff > 0 && BOOSTS[this.boost].looksOnly ? 1 : this.scale;
  },
  hurtShapes() {
    const s = this.hitScale();
    return BODY_PARTS.map(([a, b, r]) => ({ a: this.hitWorld(a), b: this.hitWorld(b), r: r * s }));
  },
  // where a striking limb starts: half way down the forearm, or the ankle
  strikeBase(limb) {
    if (!ELBOW_OF[limb]) return this.hitWorld(limb.replace('Toe', 'Ank'));
    const elbow = this.hitWorld(ELBOW_OF[limb]), hand = this.hitWorld(limb);
    return [(elbow[0] + hand[0]) / 2, (elbow[1] + hand[1]) / 2];
  },
  computeSkeleton() { this.sk = skeleton(this.pose); },
  // limbWorld: where a joint is drawn; hitWorld: where it counts for hits
  limbWorld(name) { return this.toWorld(this.sk[name]); },
  hitWorld(name) { return this.toWorld(this.sk[name], this.hitScale()); },
  toWorld(p, s = this.scale) {
    const x = p[0] * this.facing * s, y = p[1] * s;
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

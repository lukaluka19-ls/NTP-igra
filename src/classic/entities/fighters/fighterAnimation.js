// Target poses and the springs that move the body towards them.

import { POSES, PKEYS } from '../../constants/poses.js';
import { G } from '../../state/gameState.js';

export const posed = (name, extra) => Object.assign({}, POSES[name], extra);

export function idleTarget(f) {
  const breath = Math.sin(G.frame * 0.08 + f.idx * 2);
  return [posed('idle', { tA: 8 + breath * 2, fSh: 55 + breath * 4, rSh: 40 - breath * 3, bob: breath * 2.5 }), 0.2];
}

export function walkTarget(f) {
  const s = Math.sin(f.walkPhase);
  return [posed('idle', {
    fTh: 22 + s * 20, rTh: -18 - s * 20, fKn: -28 - Math.max(0, -s) * 25, rKn: -12 - Math.max(0, s) * 25,
    fSh: 55 + s * 6, rSh: 40 - s * 6, bob: Math.abs(Math.cos(f.walkPhase)) * -4,
  }), 0.35];
}

export function runTarget(f) {
  const s = Math.sin(f.t * 0.9);
  return [posed('dashR', { fSh: 55, fEl: 110, rSh: 40, rEl: 120, tA: 25, fTh: 40 + s * 40, rTh: -30 - s * 40 }), 0.5];
}

export const FOLLOW_SHARE = 0.45;    // how much of the recovery the follow-through is held
export const LOW_BLOWS = new Set(['uppercut', 'sweep']);    // they end in a crouch

// one pose per phase; a move without a wind-up or follow-through pose skips it
const ATTACK_POSES = {
  startup: a => POSES[a.pose + 'Wind'] ? [POSES[a.pose + 'Wind'], 0.6] : [POSES[a.pose], 0.55],
  active: a => [POSES[a.pose], 1],
  recover: a => {
    const follow = POSES[a.pose + 'Follow'];
    if (follow && a.f - a.startup - a.active <= a.recover * FOLLOW_SHARE) return [follow, 0.5];
    if (a.air) return [POSES.jump, 0.18];
    return [LOW_BLOWS.has(a.name) ? POSES.crouch : POSES.idle, 0.18];
  },
};

export function attackTarget(f) {
  return ATTACK_POSES[f.attackPhase()](f.attack);
}
// stuck (Mare's glue): frozen where the glue caught him instead of swaying
export function dizzyTarget(f) {
  if (f?.stuck) return [POSES.stuck, 0.35];
  return [posed('dizzy', { tA: 10 + Math.sin(G.frame * 0.09) * 14 }), 0.2];
}

export function winTarget() {
  return [posed('win', { fEl: Math.sin(G.frame * 0.25) * 20, bob: -Math.abs(Math.sin(G.frame * 0.12)) * 10 }), 0.3];
}

export const animationMethods = {
  updatePose([target, stiffness, rotation = 0]) {
    this.springTowards(target, stiffness);
    this.pose.bob += ((target.bob || 0) - this.pose.bob) * 0.3;
    this.turnBody(rotation);
    this.lift = 24 * Math.abs(Math.sin(this.rot));
  },
  springTowards(target, stiffness) {
    for (const k of PKEYS) {
      if (stiffness >= 0.95) {
        this.pose[k] = target[k];
        this.pv[k] = 0;
      } else {
        this.pv[k] = this.pv[k] * 0.35 + (target[k] - this.pose[k]) * stiffness;
        this.pose[k] += this.pv[k];
      }
    }
  },
  turnBody(rotation) {
    const rotatedElsewhere = this.state === 'held' || (this.state === 'sig' && this.sig === 'probaj' && this.pj === 3) || (this.state === 'fall' && this.spin);
    if (rotatedElsewhere) return;
    if (this.state === 'down') this.rot = rotation;
    else this.rot += (rotation - this.rot) * (this.state === 'fall' ? 0.12 : 0.2);
  },
};

'use strict';
// ============================================================
//  ANIMATION  (springs for smooth, weighty motion)
//  Each entry returns [target pose, spring stiffness, target body rotation]
// ============================================================
const posed = (name, extra) => Object.assign({}, POSES[name], extra);

function idleTarget(f) {
  const breath = Math.sin(G.frame * 0.08 + f.idx * 2);
  return [posed('idle', { tA: 8 + breath * 2, fSh: 55 + breath * 4, rSh: 40 - breath * 3, bob: breath * 2.5 }), 0.2];
}
function walkTarget(f) {
  const s = Math.sin(f.walkPhase);
  return [posed('idle', {
    fTh: 22 + s * 20, rTh: -18 - s * 20, fKn: -28 - Math.max(0, -s) * 25, rKn: -12 - Math.max(0, s) * 25,
    fSh: 55 + s * 6, rSh: 40 - s * 6, bob: Math.abs(Math.cos(f.walkPhase)) * -4,
  }), 0.35];
}
function runTarget(f) {
  const s = Math.sin(f.t * 0.9);
  return [posed('dashR', { fSh: 55, fEl: 110, rSh: 40, rEl: 120, tA: 25, fTh: 40 + s * 40, rTh: -30 - s * 40 }), 0.5];
}
function attackTarget(f) {
  const a = f.attack;
  if (a.f <= a.startup + a.active) return [POSES[a.pose], a.f > a.startup ? 1 : 0.55];
  if (a.air) return [POSES.jump, 0.18];
  return [a.name === 'uppercut' || a.name === 'sweep' ? POSES.crouch : POSES.idle, 0.18];
}
function dizzyTarget() { return [posed('dizzy', { tA: 10 + Math.sin(G.frame * 0.09) * 14 }), 0.2]; }
function winTarget() {
  return [posed('win', { fEl: Math.sin(G.frame * 0.25) * 20, bob: -Math.abs(Math.sin(G.frame * 0.12)) * 10 }), 0.3];
}
function fatalityPose() {
  const fatality = G.fat;
  if (!fatality) return POSES.win;
  const t = fatality.t;
  if (fatality.kind === 'chair') {
    return t < 70 || !fatality.hit ? POSES.point : posed('win', { bob: -Math.abs(Math.sin(G.frame * 0.12)) * 8 });
  }
  if (fatality.kind === 'foosball') return t < 34 ? POSES.foos : t < 50 ? POSES.bigKick : POSES.siu;
  return t < 26 ? POSES.crouch : t < 60 ? POSES.uppercut : POSES.win;
}

const POSE_TARGETS = {
  idle: idleTarget,
  walk: walkTarget,
  run: runTarget,
  backdash: () => [POSES.jump, 0.3],
  land: () => [POSES.land, 0.5],
  crouch: () => [POSES.crouch, 0.35],
  crouchblock: () => [POSES.cblock, 0.45],
  block: () => [POSES.block, 0.45],
  blockstun: f => [f.wasCrouch ? POSES.cblock : POSES.block, 0.45],
  jump: () => [POSES.jump, 0.22],
  attack: attackTarget,
  hit: () => [POSES.hit, 0.55],
  held: () => [POSES.hit, 0.55],
  fall: f => [POSES.fall, 0.3, -f.facing * 1.0],
  down: f => [POSES.down, 0.3, -f.facing * Math.PI / 2],
  getup: () => [POSES.crouch, 0.22],
  dizzy: dizzyTarget,
  victim: dizzyTarget,
  throw: f => [f.t < 10 ? POSES.grab : POSES.liftUp, 0.4],
  heal: f => [posed('sip', { tA: -14 - Math.sin(f.t * 0.15) * 6 }), 0.3],
  sig: f => [signatureOf(f.char).pose(f), 0.35],
  fat: () => [fatalityPose(), 0.35],
  win: winTarget,
};

Object.assign(Fighter.prototype, {
  updatePose() {
    const [target, stiffness, rotation = 0] = POSE_TARGETS[this.state](this);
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
});

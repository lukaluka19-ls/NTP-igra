// State pattern: everything that differs between fighter states lives in this one table.

import { POSES } from '../constants/poses.js';
import {
  posed,
  idleTarget,
  walkTarget,
  runTarget,
  attackTarget,
  dizzyTarget,
  winTarget,
} from '../entities/fighters/fighterAnimation.js';
import { abilityOf } from '../entities/fighters/signatures/registry.js';
import { fatalityPose, fatalityRotation } from '../entities/fatalities/registry.js';

// update(fighter, opponent)  behaviour for one frame
// pose(fighter)              [target pose, spring stiffness, body rotation]
// free         can move and block          stunned      keeps the combo counter running
// untouchable  cannot be hit               passable     bodies may overlap it
// busy         drawn in front              winReady     may switch to the win pose
// stars        stars circle the head       trails(fighter)  leaves after-images
const always = () => true;
const ground = { update: (f, o) => f.groundControl(o), free: true, winReady: true };
const slowDown = f => { f.vx *= 0.8; };

export const FIGHTER_STATES = {
  idle: { ...ground, pose: idleTarget },
  walk: { ...ground, pose: walkTarget },
  crouch: { ...ground, pose: () => [POSES.crouch, 0.35] },
  block: { ...ground, pose: () => [POSES.block, 0.45] },
  crouchblock: { ...ground, pose: () => [POSES.cblock, 0.45] },
  land: { update: (f, o) => f.updateLanding(o), pose: () => [POSES.land, 0.5], winReady: true },
  jump: { update: (f, o) => f.updateJump(o), pose: f => (f.flip > 0 ? [POSES.roll, 0.6] : [POSES.jump, 0.22]) },
  run: { update: (f, o) => f.updateRun(o), pose: runTarget, trails: always },
  backdash: { pose: () => [POSES.jump, 0.3], trails: always },
  attack: { update: (f, o) => f.updateAttack(o), pose: attackTarget, busy: true, trails: f => f.attack.heavy },
  throw: { update: f => f.updateThrow(), pose: f => [f.t < 10 ? POSES.grab : POSES.liftUp, 0.4], busy: true },
  heal: { update: f => f.updateCorba(), pose: f => [posed('sip', { tA: -14 - Math.sin(f.t * 0.15) * 6 }), 0.3], busy: true },
  sig: { update: (f, o) => f.updateSig(o), pose: f => [abilityOf(f).pose(f), 0.35], busy: true, trails: always },
  hit: { update: f => f.updateHitStun(), pose: f => [POSES[f.hitPose], 0.55], stunned: true },
  dazed: { update: f => f.updateHitStun(), pose: dizzyTarget, stunned: true, stars: true },
  blockstun: { update: f => f.updateBlockStun(), pose: f => [f.wasCrouch ? POSES.cblock : POSES.block, 0.45], stunned: true },
  fall: {
    update: f => { if (f.spin) f.rot += -f.facing * 0.45; },
    pose: f => [POSES.fall, 0.3, -f.facing * 1.0], stunned: true, trails: f => f.spin,
  },
  down: { update: (f, o) => f.updateDown(o), pose: f => [POSES.down, 0.3, -f.facing * Math.PI / 2], untouchable: true, passable: true },
  roll: { update: f => f.updateRoll(), pose: () => [POSES.roll, 0.6], untouchable: true, passable: true, trails: always },
  dodge: { update: f => f.updateDodge(), pose: () => [POSES.roll, 0.6], untouchable: true, passable: true, trails: always },
  dodgeend: { update: f => f.updateDodgeEnd(), pose: () => [POSES.crouch, 0.35] },
  getup: { update: f => f.updateGetUp(), pose: () => [POSES.crouch, 0.22], untouchable: true },
  held: { update: f => f.updateHeld(), pose: () => [POSES.hit, 0.55], stunned: true, untouchable: true, passable: true },
  dizzy: { update: slowDown, pose: dizzyTarget, stars: true },
  // once a fatality has killed him he holds still: no swaying, no breathing
  victim: { update: slowDown, pose: f => (f.ko ? [f.pose, 1] : dizzyTarget(f)), untouchable: true, passable: true },
  fat: { update: slowDown, pose: () => [fatalityPose(), 0.35, fatalityRotation()], untouchable: true, busy: true, trails: always, winReady: true },
  win: { update: f => { f.vx = 0; }, pose: winTarget },
};

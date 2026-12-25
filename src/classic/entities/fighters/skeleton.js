// Forward kinematics: pose angles to joint positions.

import { D2R } from '../../../shared/constants/screen.js';
import { L } from '../../constants/poses.js';
import { dir, add } from '../../../shared/utils/math.js';

// hip height follows the lowest knee or foot, so the body always stands on the floor
function hipPoint(pose) {
  const reach = (thigh, knee) => {
    const kneeY = L.TH * dir(thigh)[1];
    return Math.max(kneeY, kneeY + L.SH * dir(thigh + knee)[1]);
  };
  const lowest = Math.max(reach(pose.fTh, pose.fKn), reach(pose.rTh, pose.rKn));
  return [0, -lowest + (pose.bob || 0)];
}

function solveLeg(hip, thigh, knee) {
  const kneePoint = add(hip, dir(thigh), L.TH);
  const ankle = add(kneePoint, dir(thigh + knee), L.SH);
  const toe = add(ankle, dir(thigh + knee + 90), L.FOOT);
  return { knee: kneePoint, ankle, toe };
}

export function solveArm(shoulder, upper, elbow) {
  const elbowPoint = add(shoulder, dir(upper), L.UA);
  const hand = add(elbowPoint, dir(upper + elbow), L.FA);
  return { elbow: elbowPoint, hand };
}

export function skeleton(pose) {
  const hip = hipPoint(pose);
  const lean = pose.tA * D2R, spine = [Math.sin(lean), -Math.cos(lean)];
  const sh = add(hip, spine, L.TORSO);
  const rSh = [sh[0] - 6, sh[1] + 2];
  const head = add(sh, spine, L.NECK + L.HRY - 4);
  const frontArm = solveArm(sh, pose.fSh, pose.fEl), rearArm = solveArm(rSh, pose.rSh, pose.rEl);
  const frontLeg = solveLeg(hip, pose.fTh, pose.fKn), rearLeg = solveLeg(hip, pose.rTh, pose.rKn);
  return {
    hip, sh, rSh, head,
    fElb: frontArm.elbow, fHand: frontArm.hand, rElb: rearArm.elbow, rHand: rearArm.hand,
    fKnee: frontLeg.knee, fAnk: frontLeg.ankle, fToe: frontLeg.toe, rKnee: rearLeg.knee, rAnk: rearLeg.ankle, rToe: rearLeg.toe,
    tA: pose.tA, fUA: pose.fSh, rUA: pose.rSh, fFA: pose.fSh + pose.fEl, rFA: pose.rSh + pose.rEl,
    fShin: pose.fTh + pose.fKn, rShin: pose.rTh + pose.rKn,
  };
}

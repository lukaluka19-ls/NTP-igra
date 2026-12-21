'use strict';
// ============================================================
//  POSES  (degrees; limb angle 0 = straight down, +90 = forward)
// ============================================================
const POSES = {
  idle:       { tA: 8,   fSh: 55,  fEl: 115, rSh: 40,  rEl: 135, fTh: 22,  fKn: -28,  rTh: -18, rKn: -12 },
  crouch:     { tA: 45,  fSh: 70,  fEl: 105, rSh: 55,  rEl: 120, fTh: 85,  fKn: -125, rTh: 30,  rKn: -125 },
  land:       { tA: 20,  fSh: 60,  fEl: 110, rSh: 45,  rEl: 125, fTh: 45,  fKn: -70,  rTh: -2,  rKn: -55 },
  cblock:     { tA: 35,  fSh: 75,  fEl: 105, rSh: 65,  rEl: 115, fTh: 85,  fKn: -125, rTh: 30,  rKn: -125 },
  block:      { tA: 2,   fSh: 70,  fEl: 110, rSh: 60,  rEl: 120, fTh: 22,  fKn: -28,  rTh: -18, rKn: -12 },
  jab:        { tA: 14,  fSh: 95,  fEl: -3,  rSh: 40,  rEl: 135, fTh: 26,  fKn: -26,  rTh: -22, rKn: -8 },
  cross:      { tA: 22,  fSh: 45,  fEl: 125, rSh: 94,  rEl: 0,   fTh: 32,  fKn: -32,  rTh: -26, rKn: -4 },
  hook:       { tA: 24,  fSh: 80,  fEl: 50,  rSh: 40,  rEl: 135, fTh: 30,  fKn: -30,  rTh: -28, rKn: -4 },
  kick:       { tA: -18, fSh: 45,  fEl: 115, rSh: -10, rEl: 100, fTh: 98,  fKn: -6,   rTh: -8,  rKn: -4 },
  roundhouse: { tA: -28, fSh: 45,  fEl: 115, rSh: -20, rEl: 100, fTh: 125, fKn: -8,   rTh: -12, rKn: -4 },
  uppercut:   { tA: 4,   fSh: 150, fEl: 15,  rSh: 40,  rEl: 130, fTh: 50,  fKn: -60,  rTh: -12, rKn: -50 },
  sweep:      { tA: 50,  fSh: 60,  fEl: 60,  rSh: 20,  rEl: 90,  fTh: 95,  fKn: 0,    rTh: 20,  rKn: -140 },
  jump:       { tA: 10,  fSh: 55,  fEl: 115, rSh: 40,  rEl: 130, fTh: 70,  fKn: -110, rTh: 20,  rKn: -110 },
  jpunch:     { tA: 20,  fSh: 60,  fEl: 0,   rSh: 30,  rEl: 130, fTh: 70,  fKn: -110, rTh: 20,  rKn: -110 },
  jkick:      { tA: -10, fSh: 50,  fEl: 100, rSh: 0,   rEl: 120, fTh: 55,  fKn: -5,   rTh: 10,  rKn: -100 },
  hit:        { tA: -22, fSh: -10, fEl: 60,  rSh: -25, rEl: 40,  fTh: 10,  fKn: -20,  rTh: -25, rKn: -10 },
  fall:       { tA: -30, fSh: -60, fEl: 20,  rSh: -80, rEl: 20,  fTh: 40,  fKn: -40,  rTh: 20,  rKn: -30 },
  down:       { tA: 0,   fSh: 170, fEl: 10,  rSh: 160, rEl: 15,  fTh: 8,   fKn: -10,  rTh: -4,  rKn: -8 },
  sip:        { tA: -14, fSh: 105, fEl: 75,  rSh: 95,  rEl: 85,  fTh: 22,  fKn: -28,  rTh: -18, rKn: -12 },
  dashR:      { tA: 35,  fSh: 88,  fEl: 0,   rSh: -40, rEl: 20,  fTh: 70,  fKn: -60,  rTh: -50, rKn: -40 },
  win:        { tA: -5,  fSh: 175, fEl: 0,   rSh: 50,  rEl: 120, fTh: 10,  fKn: -5,   rTh: -10, rKn: -5 },
  point:      { tA: -4,  fSh: 172, fEl: 0,   rSh: 30,  rEl: 110, fTh: 22,  fKn: -24,  rTh: -18, rKn: -10 },
  grab:       { tA: 15,  fSh: 85,  fEl: 10,  rSh: 80,  rEl: 15,  fTh: 30,  fKn: -30,  rTh: -25, rKn: -8 },
  liftUp:     { tA: -6,  fSh: 165, fEl: 15,  rSh: 160, rEl: 20,  fTh: 25,  fKn: -20,  rTh: -25, rKn: -10 },
  throwOver:  { tA: 28,  fSh: 100, fEl: 5,   rSh: 95,  rEl: 10,  fTh: 35,  fKn: -30,  rTh: -30, rKn: -5 },
  windBack:   { tA: -12, fSh: -50, fEl: 70,  rSh: 60,  rEl: 110, fTh: 20,  fKn: -20,  rTh: -25, rKn: -10 },
  throwFwd:   { tA: 22,  fSh: 100, fEl: 0,   rSh: 20,  rEl: 120, fTh: 32,  fKn: -32,  rTh: -26, rKn: -4 },
  foos:       { tA: 10,  fSh: 80,  fEl: 15,  rSh: 75,  rEl: 20,  fTh: 22,  fKn: -28,  rTh: -18, rKn: -12 },
  cr7:        { tA: -8,  fSh: 12,  fEl: 5,   rSh: -12, rEl: 5,   fTh: 28,  fKn: -2,   rTh: -28, rKn: -2 },
  bigKick:    { tA: -32, fSh: -30, fEl: 40,  rSh: 60,  rEl: 40,  fTh: 130, fKn: -5,   rTh: -15, rKn: -8 },
  siu:        { tA: -12, fSh: -45, fEl: 0,   rSh: -40, rEl: 0,   fTh: 25,  fKn: -5,   rTh: -25, rKn: -5 },
  drink:      { tA: -25, fSh: 160, fEl: 40,  rSh: 150, rEl: 50,  fTh: 22,  fKn: -28,  rTh: -18, rKn: -12 },
  flex:       { tA: 0,   fSh: 90,  fEl: 90,  rSh: 85,  rEl: 95,  fTh: 30,  fKn: -15,  rTh: -30, rKn: -10 },
  cast:       { tA: 5,   fSh: 95,  fEl: -5,  rSh: 165, rEl: 5,   fTh: 25,  fKn: -25,  rTh: -20, rKn: -10 },
  dizzy:      { tA: 10,  fSh: 5,   fEl: 20,  rSh: -5,  rEl: 15,  fTh: 15,  fKn: -20,  rTh: -15, rKn: -15 },
};
const PKEYS = Object.keys(POSES.idle);

// ============================================================
//  SKELETON (forward kinematics)
// ============================================================
const L = { TH: 58, SH: 56, TORSO: 84, NECK: 8, UA: 44, FA: 42, HRX: 34, HRY: 41, FOOT: 24 };

function dir(degrees) {
  const radians = degrees * D2R;
  return [Math.sin(radians), Math.cos(radians)];
}
function add(point, direction, length) {
  return [point[0] + direction[0] * length, point[1] + direction[1] * length];
}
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
function solveArm(shoulder, upper, elbow) {
  const elbowPoint = add(shoulder, dir(upper), L.UA);
  const hand = add(elbowPoint, dir(upper + elbow), L.FA);
  return { elbow: elbowPoint, hand };
}
function skeleton(pose) {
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

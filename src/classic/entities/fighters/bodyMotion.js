// How the body is drawn: the pose from fighterAnimation.js with weight added. Feet stay where they are put and
// step after the body, hips and shoulders drive the blows, and a hit body gives way.
// Drawing only: it reads the fighter and writes nothing but fighter.motion and fighter.look.
// Hit boxes, reach and every rule of the fight use fighter.sk, so the fight must never read these two.

import { D2R, TAU } from '../../../shared/constants/screen.js';
import { L, POSES, PKEYS } from '../../constants/poses.js';
import { STANCES, DEFAULT_STANCE } from '../../constants/stances.js';
import { STEP_PER_PIXEL } from '../../constants/fighter.js';
import { clamp, dir, add } from '../../../shared/utils/math.js';
import { G } from '../../state/gameState.js';
import { skeleton, solveArm } from './skeleton.js';
import { FOLLOW_SHARE, LOW_BLOWS } from './fighterAnimation.js';

// states whose props, partner or scene are placed on the plain skeleton: drawn exactly as posed
const EXACT = new Set(['sig', 'fat', 'heal', 'throw', 'held', 'win', 'roll', 'dodge']);
const LEGS = [
  { name: 'f', angles: ['fTh', 'fKn'], phase: 0, stand: 9 },
  { name: 'r', angles: ['rTh', 'rKn'], phase: Math.PI, stand: -9 },
];

// ---------- blows: how far (px) the hips go forward and the front shoulder leads (minus: the rear one) ----------
const DRIVE = {
  jab: { hip: 7, twist: 8 },
  cross: { hip: 13, twist: -13 },
  hook: { hip: 9, twist: 14 },
  kick: { hip: 7, twist: -9 },
  roundhouse: { hip: 5, twist: -13 },
  uppercut: { hip: 9, twist: 12 },
  sweep: { hip: 3, twist: -6 },
  jpunch: { hip: 0, twist: 9 },
  jkick: { hip: 0, twist: -8 },
};
const WIND_SHARE = -0.55;                 // the wind-up loads the other way
const REST = { hip: 0, twist: 0 };
// the arms that are free in a blow: they go where the stance has them, and trail behind instead of snapping with it
const FREE_ARMS = { fHand: ['rear'], rHand: ['front'], fToe: ['front', 'rear'] };
const ARM_ANGLES = { front: ['fSh', 'fEl'], rear: ['rSh', 'rEl'] };
const TRAIL_RATE = 0.4;

// ---------- feet ----------
const STEP_FRAMES = 8, STEP_HEIGHT = 11, STEP_AFTER = 24, STEP_AFTER_LOW = 10, DRAG_LIMIT = 62;
const FREE_HEIGHT = 16;                   // a foot posed higher than this is off the floor
const HALF_STRIDE = Math.PI / STEP_PER_PIXEL / 2, SWING_HEIGHT = 15;
const LEG_REACH = L.TH + L.SH - 1.5;
const BALL_OF_FOOT = 22;                  // ankle to the ball of the foot, which stays down when the heel lifts

export function createMotion() {
  return {
    pose: null, hip: 0, twist: 0, gait: 0, low: 0, headSnap: 0, settle: 0, state: '', facing: 0,
    recoil: { lean: 0, leanV: 0, hip: 0, hipV: 0, sink: 0, sinkV: 0 },
    feet: { f: newFoot(), r: newFoot() },
  };
}

// x is on the stage; dx and dy are the distance to the posed ankle that still has to fade
const newFoot = () => ({ x: null, planted: false, step: 0, from: 0, dx: 0, dy: 0, angle: 0 });

// ---------- the pose that is drawn ----------
// getting up: push off the floor with the rear hand, onto one knee, then stand
const RISING = [[8, POSES.pushUp], [15, POSES.kneel], [99, POSES.land]];

const styleOf = f => STANCES[f.outfit?.stance?.item] || STANCES[DEFAULT_STANCE];

// where the stance has the arms that do not strike
function freeArms(f) {
  const { stand, free } = styleOf(f);
  return Object.assign({}, ...FREE_ARMS[f.attack.limb].map(arm =>
    (f.attack.limb !== 'fToe' && free?.[arm]) || Object.fromEntries(ARM_ANGLES[arm].map(key => [key, stand[key]]))));
}

// the end of a blow goes straight back to the stance, except low ones, which come up from a crouch
function isReturning(f) {
  if (f.state !== 'attack' || f.attack.air || LOW_BLOWS.has(f.attack.name)) return false;
  const { f: frame, startup, active, recover } = f.attack;
  return frame - startup - active > recover * FOLLOW_SHARE;
}

// idle, walk and block are only the plain skeleton's names for the stance
function stanceOf(f) {
  const { stand, block } = styleOf(f);
  if (f.state === 'block' || (f.state === 'blockstun' && !f.wasCrouch)) return [{ ...stand, ...block }, 0.45];
  return f.state === 'idle' || f.state === 'walk' || isReturning(f) ? [stand, 0.28] : null;
}

function drawnTarget(f) {
  const stance = stanceOf(f);
  if (stance) return stance;
  if (f.state === 'getup') return [RISING.find(([until]) => f.t <= until)[1], 0.3];
  if (f.state === 'jump' && f.flip <= 0) return [stretchedJump(f), 0.3];
  if (f.state === 'fall') return [flailing(f), 0.35];
  if (f.state === 'run') return [sprint(f), 0.6];
  if (f.state === 'attack') return [{ ...f.pose, ...freeArms(f) }, 1];
  if (f.state === 'crouch' || f.state === 'land') return [{ ...f.pose, ...styleOf(f).low }, 0.4];
  return [f.pose, 1];
}

const mix = (a, b, share) => Object.fromEntries(PKEYS.map(key => [key, a[key] + (b[key] - a[key]) * share]));

// legs push off, tuck at the top and reach for the floor again
function stretchedJump(f) {
  const speed = clamp(Math.abs(f.vy) / 16, 0, 1);
  return mix(f.pose, f.vy < 0 ? POSES.takeOff : POSES.reachDown, speed * speed * 0.8);
}

// arms and legs drag behind the way he is thrown
function flailing(f) {
  const drag = clamp(f.vy * 2.2, -30, 30), pose = { ...f.pose };
  pose.fSh += drag;
  pose.rSh += drag * 1.3;
  pose.fTh -= drag * 0.6;
  pose.rTh -= drag * 0.35;
  pose.fKn -= Math.abs(drag) * 0.8;
  return pose;
}

const RUN_CADENCE = 0.45, RUN_HEIGHT = 99;

// long strides: the knee folds as the leg comes through, the arms pump against the legs
function sprint(f) {
  const phase = f.t * RUN_CADENCE, s = Math.sin(phase), c = Math.cos(phase);
  return {
    ...f.pose, tA: 24,
    fTh: 14 + s * 46, fKn: -28 - 62 * Math.max(0, c), rTh: 14 - s * 46, rKn: -28 - 62 * Math.max(0, -c),
    fSh: 25 - s * 48, fEl: 88, rSh: 25 + s * 48, rEl: 88,
  };
}

function followPose(f, m) {
  const [target, rate] = drawnTarget(f);
  const trailing = f.state === 'attack' ? FREE_ARMS[f.attack.limb].flatMap(arm => ARM_ANGLES[arm]) : [];
  // leaving a drawn-only pose, close the gap over a few frames
  m.low = rate < 1 ? 1 : m.low * 0.7;
  const landing = f.state === 'attack' && f.attackPhase() === 'active';   // the blow is drawn where it hits
  const catchUp = landing ? 1 : rate < 1 ? rate : 1 - m.low * 0.7;
  for (const key of PKEYS) {
    const share = trailing.includes(key) ? TRAIL_RATE : catchUp;
    m.pose[key] += (target[key] - m.pose[key]) * share;
  }
  m.pose.bob = f.pose.bob;
}

// ---------- weight ----------
function driveOf(f) {
  if (f.state !== 'attack') return [REST, 0.22];
  const drive = DRIVE[f.attack.pose] || REST, phase = f.attackPhase();
  if (phase === 'startup') return [{ hip: drive.hip * WIND_SHARE, twist: drive.twist * WIND_SHARE }, 0.45];
  return phase === 'active' ? [drive, 0.8] : [REST, 0.16];
}

// the whole body hangs on a damped spring that blows knock out of place
function springBack(recoil, name, stiffness, damping) {
  const speed = name + 'V';
  recoil[speed] = (recoil[speed] - recoil[name] * stiffness) * damping;
  recoil[name] += recoil[speed];
}

function feelBlow(f, m) {
  const { recoil } = m, struck = f.headSnap < m.headSnap - 0.1, push = clamp(Math.abs(f.vx), 2, 12);
  if (struck && f.is('stunned')) {
    recoil.leanV += (f.hitPose === 'hitMid' && f.state === 'hit' ? 1 : -1) * (3 + push * 0.45);
    recoil.hipV -= 1.5 + push * 0.3;
    recoil.sinkV += 1 + push * 0.12;
  }
  if (f.state === 'blockstun' && m.state !== 'blockstun') {
    recoil.leanV -= 3;
    recoil.hipV -= 2.6;
    recoil.sinkV += 1.2;
  }
  m.headSnap = f.headSnap;
  springBack(recoil, 'lean', 0.12, 0.78);
  springBack(recoil, 'hip', 0.12, 0.78);
  springBack(recoil, 'sink', 0.16, 0.76);
}

// small shifts of weight from foot to foot; two rhythms that never line up, so it does not look looped
function sway(f) {
  if (f.stuck) return { hip: 0, lean: 0, sink: 0, hands: 0 };
  const t = G.frame + f.idx * 41;
  if (f.state === 'dazed' || f.state === 'dizzy') return { hip: Math.sin(t * 0.09) * 9, lean: 0, sink: 3 + Math.sin(t * 0.18) * 3, hands: 0 };
  if (!f.is('free') || f.state === 'crouch' || f.state === 'crouchblock') return { hip: 0, lean: 0, sink: 0, hands: 0 };
  const { sway: far, bounce: [height, speed] } = styleOf(f);
  return {
    hip: (Math.sin(t * 0.055) * 3.5 + Math.sin(t * 0.023) * 2.5) * Math.min(far, 3),
    lean: (Math.sin(t * 0.055 + 0.8) * 1.6 + Math.sin(t * 0.031) * 0.8) * far,
    sink: height + 1 + Math.sin(t * speed) * height,
    hands: Math.sin(t * 0.07 + 1) * 3 + Math.sin(t * 0.19) * 1.5,
  };
}

// ---------- feet ----------
// one half of the cycle the foot is on the floor and the body passes over it, the other half it swings through
function strideOf(f, leg) {
  const half = HALF_STRIDE / f.scale;
  const phase = (((f.walkPhase + leg.phase) % TAU) + TAU) % TAU;
  if (phase < Math.PI) {
    const x = half - 2 * half * phase / Math.PI;
    return { x: leg.stand + x, y: -Math.max(0, -x - half * 0.35) * 0.3 };
  }
  const swing = (phase - Math.PI) / Math.PI, eased = swing * swing * (3 - 2 * swing);
  return { x: leg.stand - half + 2 * half * eased, y: -SWING_HEIGHT * Math.sin(Math.PI * swing) - (1 - swing) * half * 0.2 };
}

const isKicking = (f, leg) => f.state === 'attack' && f.attack.limb === leg.name + 'Toe';
const standsOnFloor = f => Math.abs(f.y - (f.floorY ?? f.y)) < 0.5 && Math.abs(f.rot) < 0.12 && f.vy >= 0;

// the drawn ankle, from the feet: { x, y } seen from the fighter
function moveFoot(f, m, leg, posed, otherFoot) {
  const foot = m.feet[leg.name], unit = f.facing * f.scale;
  const free = EXACT.has(f.state) || isKicking(f, leg) || f.state === 'run' || !standsOnFloor(f) || (posed.y < -FREE_HEIGHT && f.state !== 'walk');
  if (free) return swingFreely(f, foot, posed, unit, isKicking(f, leg) && f.attackPhase() === 'active');
  if (!foot.planted) Object.assign(foot, { planted: true, step: 0, x: f.x + (posed.x + foot.dx) * unit });
  const wanted = f.x + posed.x * unit;
  let y = posed.y;
  if (m.gait > 0.02) {
    const stride = strideOf(f, leg), x = f.x + stride.x * unit;
    foot.x += (x - foot.x) * m.gait;
    y += (stride.y - y) * m.gait;
    foot.step = 0;
  } else {
    y += takeSteps(f, foot, wanted, otherFoot);
    foot.x = clamp(foot.x, wanted - DRAG_LIMIT * f.scale, wanted + DRAG_LIMIT * f.scale);
  }
  foot.dy *= 0.6;
  foot.dx = (foot.x - f.x) / unit - posed.x;
  return { x: posed.x + foot.dx, y: Math.min(0, y + foot.dy) };
}

function swingFreely(f, foot, posed, unit, exact) {
  const fade = exact ? 0 : 0.6;
  foot.dx *= fade;
  foot.dy *= fade;
  Object.assign(foot, { planted: false, step: 0, x: f.x + (posed.x + foot.dx) * unit });
  return { x: posed.x + foot.dx, y: posed.y + foot.dy };
}

// a foot left too far from where the pose wants it is picked up and put down there, one foot at a time
function takeSteps(f, foot, wanted, other) {
  const away = Math.abs(wanted - foot.x) / f.scale;
  const low = f.state === 'crouch' || f.state === 'crouchblock' || f.state === 'land' || f.state === 'dodgeend';
  if (!foot.step && away > (low ? STEP_AFTER_LOW : STEP_AFTER) && (!other.step || away > STEP_AFTER * 1.8)) Object.assign(foot, { step: 1, from: foot.x });
  if (!foot.step) return 0;
  const done = foot.step / STEP_FRAMES, eased = done * done * (3 - 2 * done);
  foot.x = foot.from + (wanted + f.vx * 2 - foot.from) * eased;
  foot.step = done >= 1 ? 0 : foot.step + 1;
  return -STEP_HEIGHT * Math.sin(Math.PI * done);
}

// ---------- joints ----------
// the knee between hip and ankle, always bending forwards
function bendKnee(hip, ankle) {
  const across = ankle[0] - hip[0], down = ankle[1] - hip[1];
  const length = clamp(Math.hypot(across, down), Math.abs(L.TH - L.SH) + 1, L.TH + L.SH - 0.01);
  const toKnee = Math.acos(clamp((L.TH * L.TH + length * length - L.SH * L.SH) / (2 * L.TH * length), -1, 1));
  return Math.atan2(across, down) / D2R + toKnee / D2R;
}

function placeLeg(hip, at, angle) {
  const ankle = [at.x, at.y], thigh = bendKnee(hip, ankle), knee = add(hip, dir(thigh), L.TH);
  const shin = Math.atan2(ankle[0] - knee[0], ankle[1] - knee[1]) / D2R;
  return { knee, ankle, shin, toe: add(ankle, dir(angle + 90), L.FOOT) };
}

// flat on the floor, up on its ball when the heel lifts, square to the shin in the air or on one knee
function footAngle(foot, at, posedShin) {
  const flat = -Math.asin(clamp(-at.y / BALL_OF_FOOT, 0, 0.9)) / D2R;
  const wanted = foot.planted && posedShin > -75 ? flat : posedShin;
  foot.angle += (wanted - foot.angle) * (foot.planted ? 0.6 : 0.75);
  return foot.angle;
}

// both feet have to reach the floor, so a wide stance sits lower
function hipHeight(wanted, hipX, ankles) {
  const lowest = ankles.filter(at => at.planted).map(at => at.y - Math.sqrt(Math.max(400, LEG_REACH ** 2 - (at.x - hipX) ** 2)));
  return Math.max(wanted, ...lowest);
}

export function moveBody(f) {
  const m = f.motion;
  if (!m.pose) m.pose = { ...f.pose };
  if (m.facing !== f.facing) for (const foot of Object.values(m.feet)) Object.assign(foot, { planted: false, dx: 0, dy: 0 });
  followPose(f, m);
  feelBlow(f, m);
  const exact = EXACT.has(f.state), [drive, rate] = exact ? [REST, 0.35] : driveOf(f);
  m.hip += (drive.hip - m.hip) * rate;
  m.twist += (drive.twist - m.twist) * rate;
  m.gait += ((f.state === 'walk' ? 1 : 0) - m.gait) * (f.state === 'walk' ? 0.25 : 1);
  const upright = standsOnFloor(f) && !exact, shift = upright ? sway(f) : { hip: 0, lean: 0, sink: 0, hands: 0 };
  f.look = settle(f, m, joints(f, m, shift, upright));
  Object.assign(m, { state: f.state, facing: f.facing });
}

function joints(f, m, shift, upright) {
  const { recoil } = m, bob = m.pose.bob || 0;
  const pose = { ...m.pose, tA: m.pose.tA + shift.lean + recoil.lean, fSh: m.pose.fSh + shift.hands, rSh: m.pose.rSh - shift.hands * 0.7 };
  const base = f.state === 'run' ? atRunHeight(skeleton(pose), f) : skeleton(pose);
  const hipX = m.hip + shift.hip + recoil.hip;
  const posed = LEGS.map(({ name }) => ({ x: base[name + 'Ank'][0] + (upright ? 0 : hipX), y: base[name + 'Ank'][1] - (upright ? bob : 0) }));
  if (isKicking(f, LEGS[0])) posed[0].x += hipX;
  const { feet } = m, ankles = LEGS.map((leg, i) => ({ ...moveFoot(f, m, leg, posed[i], feet[leg.name === 'f' ? 'r' : 'f']), planted: feet[leg.name].planted }));
  const hip = [hipX, hipHeight(base.hip[1] + shift.sink + Math.max(0, recoil.sink), hipX, ankles)];
  return { ...base, ...upperBody(pose, hip, m.twist), ...legs(hip, ankles, feet, base) };
}

// the plain skeleton hangs from its lowest foot, which would throw a runner up and down
function atRunHeight(base, f) {
  const hip = [base.hip[0], -RUN_HEIGHT - 4 * Math.cos(2 * f.t * RUN_CADENCE)], drop = hip[1] - base.hip[1];
  const lower = ankle => [ankle[0], Math.min(0, ankle[1] + drop)];
  return { ...base, hip, fAnk: lower(base.fAnk), rAnk: lower(base.rAnk) };
}

// ---------- the floor under a lying or rising body ----------
const BOUNCE_FRAMES = 13, BOUNCE_HEIGHT = 11, HIP_THICKNESS = 20;

// how far (px, down) the drawn body has to move: a small bounce after a fall, and never hovering while getting up
function floorGap(f, look) {
  if (f.state === 'down') return f.t < BOUNCE_FRAMES ? -BOUNCE_HEIGHT * Math.sin(Math.PI * f.t / BOUNCE_FRAMES) : 0;
  if (f.state !== 'getup') return 0;
  const height = name => f.toWorld(look[name])[1];
  return f.y - Math.max(height('hip') + HIP_THICKNESS * f.scale, ...['fKnee', 'rKnee', 'fAnk', 'rAnk'].map(height));
}

function settle(f, m, look) {
  const gap = floorGap(f, look);
  m.settle += (gap - m.settle) * (f.state === 'getup' ? 0.5 : f.state === 'down' ? 1 : 0.35);
  if (Math.abs(m.settle) < 0.1) return look;
  const x = Math.sin(f.rot) * m.settle / f.scale * f.facing, y = Math.cos(f.rot) * m.settle / f.scale;
  return Object.fromEntries(Object.entries(look).map(([name, value]) => [name, Array.isArray(value) ? [value[0] + x, value[1] + y] : value]));
}

function legs(hip, ankles, feet, base) {
  const [front, rear] = LEGS.map(({ name }, i) => placeLeg(hip, ankles[i], footAngle(feet[name], ankles[i], base[name + 'Shin'])));
  return {
    fKnee: front.knee, fAnk: front.ankle, fToe: front.toe, fShin: front.shin, fFoot: feet.f.angle,
    rKnee: rear.knee, rAnk: rear.ankle, rToe: rear.toe, rShin: rear.shin, rFoot: feet.r.angle,
  };
}

// chest is where the spine ends; the shoulders turn about it
function upperBody(pose, hip, twist) {
  const lean = pose.tA * D2R, spine = [Math.sin(lean), -Math.cos(lean)], out = [Math.cos(lean), Math.sin(lean)];
  const chest = add(hip, spine, L.TORSO);
  const sh = add(chest, out, twist), rSh = add([chest[0] - 6, chest[1] + 2], out, -twist);
  const front = solveArm(sh, pose.fSh, pose.fEl), rear = solveArm(rSh, pose.rSh, pose.rEl);
  return {
    hip, chest, sh, rSh, head: add(chest, spine, L.NECK + L.HRY - 4), tA: pose.tA,
    fElb: front.elbow, fHand: front.hand, rElb: rear.elbow, rHand: rear.hand,
  };
}

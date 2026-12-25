// The camera behind and above your fighter, aimed along the line to the opponent. It swings round
// smoothly, moves back as far as it must to keep both in frame, never goes underground, and heavy
// blows jolt it and punch it in for a moment.

import * as THREE from 'three';
import { STATES } from '../../sim/states.js';

const STANDING_HEIGHT = 1.85, ANCHOR_HEIGHT = 1.2;       // metres above a fighter's feet
const NEAREST = 4.5, FARTHEST = 200, STEP_BACK = 1.3, REFINEMENTS = 8;
const LIFT = 0.7, LIFT_PER_METRE = 0.12;      // above the line back
// to the right of it: further in close quarters, so that your own back does not hide your blows
const SHOULDER = 1, CLOSE_SHOULDER = 2.6;
const CLOSE_GAP = 2, OPEN_GAP = 6;                       // metres apart under which the one, over which the other
const PITCH_SHARE = 0.8, STEEPEST = 0.95;                // of the way the camera tips towards the opponent
const SWING = 0.15, CLOSE_IN = 0.08, PULL_BACK = 0.1;    // shares of the way covered each tick
const SWING_SPEED = 3.5 / 60;                            // radians a tick: the fastest it swings round
const TURN_ROUND = 0.14, TURN_TICKS = 40;                // the share of the way to a new opponent covered each tick, and for how long
const OVERHEAD = 0.75;                                   // metres apart on the ground, under which one is over the other
const EDGE_MARGIN = 1;                                   // the share of the half picture no one may leave
// metres the camera shakes by when something heavy happens
const JOLTS = Object.freeze({ hit: 0.03, stomped: 0.04, launched: 0.12, guardBroken: 0.1, rockBroken: 0.1, crashed: 0.09, ko: 0.2 });
const JOLT_FADE = 0.85, LEAST_JOLT = 0.005;              // share left after each tick
// shares of the picture it zooms in by; small, so that whoever was in the frame stays in it
const PUNCHES = Object.freeze({ perfect: 0.035, launched: 0.05, guardBroken: 0.045, crashed: 0.025, ko: 0.07 });
const PUNCH_FADE = 0.87, LEAST_PUNCH = 0.002;
const ROLL = 0.12;                                       // share of the way to a roll covered each tick
const GROUND_CLEARANCE = 0.5;
const AIM_MARGIN = 0.85, FRAME_MARGIN = 0.92;            // shares of the half picture

const shareAfter = (perTick, ticks) => 1 - (1 - perTick) ** ticks;
const turnBetween = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const raise = ({ x, y, z }, height) => new THREE.Vector3(x, y + height, z);

// yaw 0 faces +z and pitch is positive upwards
function pointAlong(yaw, pitch) {
  const flat = Math.cos(pitch);
  return new THREE.Vector3(Math.sin(yaw) * flat, Math.sin(pitch), Math.cos(yaw) * flat);
}

function measurePitch(from, to) {
  const flat = Math.hypot(to.x - from.x, to.z - from.z);
  return Math.atan2(to.y - from.y, flat);
}

// as near to `wanted` as it can be while everything from `lowest` to `highest` stays within `below` under it and
// `above` over it
function aimWithin(wanted, lowest, highest, below, above = below) {
  const least = highest - above, most = lowest + below;
  return least > most ? (least + most) / 2 : THREE.MathUtils.clamp(wanted, least, most);
}

function pickShoulder(gap) {
  return THREE.MathUtils.lerp(CLOSE_SHOULDER, SHOULDER, THREE.MathUtils.smoothstep(gap, CLOSE_GAP, OPEN_GAP));
}

// thrown or chasing: the distance changes fast, and the camera is not to snap back and forth with it
function isRushing({ state }) {
  const motion = STATES[state]?.motion;
  return motion === 'thrown' || motion === 'chase';
}

// floorAt(x, z): the height of the ground there; ceiling: the share of the upper half of the picture that is clear
// for the fighters, as there are readings across the top in a team fight
export function createChaseCamera(camera, floorAt = () => 0, ceiling = 1) {
  let rig = null;     // yaw and pitch of the line back from the fighter, how far along it and how far beside it
  let jolt = 0, joltAge = 0, punch = 0;
  let turning = 0;    // ticks left of coming round to a new opponent

  function placeEye(anchor, { yaw, pitch, shoulder }, distance) {
    const right = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw));
    const eye = anchor.clone().addScaledVector(pointAlong(yaw, pitch), -distance).addScaledVector(right, shoulder);
    eye.y += LIFT + LIFT_PER_METRE * distance;
    eye.y = Math.max(eye.y, floorAt(eye.x, eye.z) + GROUND_CLEARANCE);
    return eye;
  }

  // looks at the target as squarely as keeping every point in the picture allows
  function aimAt(target, points, yaw) {
    const halfHeight = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * AIM_MARGIN;
    const eye = camera.position;
    const measureYaw = point => turnBetween(yaw, Math.atan2(point.x - eye.x, point.z - eye.z));
    const yaws = points.map(measureYaw), pitches = points.map(point => measurePitch(eye, point));
    const turn = aimWithin(measureYaw(target), Math.min(...yaws), Math.max(...yaws), Math.atan(halfHeight * camera.aspect));
    const tip = aimWithin(measurePitch(eye, target), Math.min(...pitches), Math.max(...pitches), Math.atan(halfHeight),
      Math.atan(halfHeight * ceiling));
    camera.lookAt(eye.clone().add(pointAlong(yaw + turn, tip)));
    camera.updateMatrixWorld();
  }

  function isInFrame(point, margin) {
    const seen = point.clone().applyMatrix4(camera.matrixWorldInverse);
    if (seen.z > -camera.near) return false;
    seen.applyMatrix4(camera.projectionMatrix);
    return Math.abs(seen.x) <= margin && seen.y >= -margin && seen.y <= margin * ceiling;
  }

  function frame(anchor, swing, distance, target, points, margin = FRAME_MARGIN) {
    camera.position.copy(placeEye(anchor, swing, distance));
    aimAt(target, points, swing.yaw);
    return points.every(point => isInFrame(point, margin));
  }

  // the nearest distance that frames everything: backed off in big steps, then narrowed down,
  // so the camera glides rather than hops as the fighters draw apart
  function measureDistance(anchor, swing, target, points, margin) {
    const isFar = distance => frame(anchor, swing, distance, target, points, margin);
    let short = NEAREST, far = NEAREST;
    while (far < FARTHEST && !isFar(far)) {
      short = far;
      far *= STEP_BACK;
    }
    for (let i = 0; i < REFINEMENTS; i++) {
      const middle = (short + far) / 2;
      if (isFar(middle)) far = middle;
      else short = middle;
    }
    return far;
  }

  // the way from one to the other; kept as it was while one is over the other, where it says nothing
  function takeBearing(me, them) {
    const x = them.pos.x - me.pos.x, z = them.pos.z - me.pos.z;
    if (Math.hypot(x, z) >= OVERHEAD) return Math.atan2(x, z);
    return rig ? rig.yaw : me.yaw;
  }

  function swingTowards({ yaw, pitch, shoulder }, ticks, still) {
    if (!rig || still) return { yaw, pitch, shoulder };
    const share = shareAfter(turning > 0 ? TURN_ROUND : SWING, ticks);
    const fastest = turning > 0 ? Infinity : SWING_SPEED * ticks;
    const turn = THREE.MathUtils.clamp(turnBetween(rig.yaw, yaw) * share, -fastest, fastest);
    const ease = (from, to) => from + (to - from) * share;
    return { yaw: rig.yaw + turn, pitch: ease(rig.pitch, pitch), shoulder: ease(rig.shoulder, shoulder) };
  }

  const easeDistance = (needed, perTick, ticks) => rig.distance + (needed - rig.distance) * shareAfter(perTick, ticks);

  // backs off at once, so nobody leaves the picture, but closes in gently. While one of them rushes
  // it also backs off gently, though never so little that someone is out of the picture.
  function pickDistance({ anchor, swing, target, points, ticks, isEasing }) {
    const needed = measureDistance(anchor, swing, target, points, FRAME_MARGIN);
    if (!rig) return needed;
    if (needed < rig.distance) return easeDistance(needed, CLOSE_IN, ticks);
    if (!isEasing) return needed;
    const least = measureDistance(anchor, swing, target, points, EDGE_MARGIN);
    return Math.max(least, easeDistance(needed, PULL_BACK, ticks));
  }

  // on the way round to a new opponent only your own fighter is sure to be in the picture; how far off it
  // is to be is measured where it will end up
  function turnRound({ anchor, wanted, swing, target, points }, ticks) {
    const needed = measureDistance(anchor, wanted, target, points, FRAME_MARGIN);
    const distance = easeDistance(needed, TURN_ROUND, ticks);
    frame(anchor, swing, distance, target, points.slice(0, points.length / 2));
    return distance;
  }

  function frameBoth({ anchor, swing, target, points, isEasing }, ticks, still) {
    const distance = still ? measureDistance(anchor, swing, target, points, FRAME_MARGIN)
      : pickDistance({ anchor, swing, target, points, ticks, isEasing });
    frame(anchor, swing, distance, target, points);
    return distance;
  }

  function shake(ticks) {
    joltAge += ticks;
    jolt *= JOLT_FADE ** ticks;
    if (jolt < LEAST_JOLT) return;
    camera.position.x += Math.sin(joltAge * 2.1) * jolt;
    camera.position.y += Math.cos(joltAge * 2.9) * jolt;
    camera.updateMatrixWorld();
  }

  function zoom(amount) {
    if (camera.zoom === 1 + amount) return;
    camera.zoom = 1 + amount;
    camera.updateProjectionMatrix();
  }

  function punchIn(ticks) {
    punch *= PUNCH_FADE ** ticks;
    if (punch < LEAST_PUNCH) punch = 0;
    zoom(punch);
  }

  // to begin afresh, as on another fighter
  function cut() {
    rig = null;
    jolt = punch = turning = 0;
  }

  // the opponent has changed: it comes round to the new one
  function turnTo() { turning = TURN_TICKS; }

  // cue: one of those the scene takes from the fight; a new match starts the camera afresh
  function react({ type }) {
    if (type === 'newMatch') cut();
    jolt = Math.max(jolt, JOLTS[type] ?? 0);
    punch = Math.max(punch, PUNCHES[type] ?? 0);
  }

  // the view eases over to the roll asked for, and back
  const easeRoll = (roll, ticks) => (rig?.roll ?? 0) + (roll - (rig?.roll ?? 0)) * shareAfter(ROLL, ticks);

  function rollView(roll) {
    camera.rotateZ(roll);
    camera.updateMatrixWorld();
  }

  // me, them: sim fighters; lift: metres one who rides is drawn above their feet. still: the player asked
  // for reduced motion, so nothing lags, swings, shakes, zooms or tilts. tilt: radians the view is to be rolled
  function follow(me, them, ticks, still, tilt = 0) {
    zoom(0);    // the framing is worked out on the lens as it is
    const anchor = raise(me.pos, ANCHOR_HEIGHT + (me.lift ?? 0)), target = raise(them.pos, ANCHOR_HEIGHT + (them.lift ?? 0));
    const points = [me, them].flatMap(({ pos, lift = 0 }) => [raise(pos, 0), raise(pos, STANDING_HEIGHT + lift)]);
    const tipped = THREE.MathUtils.clamp(measurePitch(anchor, target) * PITCH_SHARE, -STEEPEST, STEEPEST);
    const wanted = { yaw: takeBearing(me, them), pitch: tipped, shoulder: pickShoulder(anchor.distanceTo(target)) };
    const swing = swingTowards(wanted, ticks, still);
    const isEasing = !still && (isRushing(me) || isRushing(them));
    const shot = { anchor, wanted, swing, target, points, isEasing };
    const distance = turning > 0 && rig && !still ? turnRound(shot, ticks) : frameBoth(shot, ticks, still);
    turning = Math.max(0, turning - ticks);
    const roll = still ? 0 : easeRoll(tilt, ticks);
    rig = { ...swing, distance, roll };
    rollView(roll);
    if (still) return;
    shake(ticks);
    punchIn(ticks);
  }
  return { follow, react, turnTo, cut };
}

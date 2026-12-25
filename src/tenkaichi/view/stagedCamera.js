// The camera outside the fight: on each fighter as they step up before it, and closing in on the
// winner after it. Nothing here shakes, and with reduced motion it cuts instead of moving.

import * as THREE from 'three';

const degrees = THREE.MathUtils.degToRad;

// A shot, by where the eye is from the feet of who it shows: angle to the side of the way they face,
// distance on the ground and height; aim is the height looked at. The mask is flat and further than
// about 25 degrees to the side stands visibly off the face, so the entrance starts inside that and
// drifts round to the front.
const ENTRANCE_FROM = Object.freeze({ angle: degrees(22), distance: 3.9, height: 1.5, aim: 0.9 });
const ENTRANCE_TO = Object.freeze({ angle: degrees(6), distance: 3.4, height: 1.5, aim: 0.9 });
const ENTRANCE_STILL = Object.freeze({ angle: degrees(14), distance: 3.7, height: 1.5, aim: 0.9 });
// the winner ends between the readings above and the end screen below
const CLOSING = Object.freeze({ distance: 5.2, height: 1.45, aim: 0.83 });
// the first with a clear view; the wider ones show the mask off the face, so only then
const CLOSING_ANGLES = [22, -22, 12, -12, 0, 30, -30, 45, -45, 90, -90, 150, -150].map(degrees);
const BODY_MIDDLE = 1, BODY_SPAN = 0.7;    // the ball the beaten one would fill, standing in the way
const HOLD_TICKS = 45, CLOSE_TICKS = 75;    // the last blow is seen out, then the camera moves in
const GROUND_CLEARANCE = 0.4;

const turnBetween = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

const mixShots = (from, to, share) => ({
  azimuth: from.azimuth + turnBetween(from.azimuth, to.azimuth) * share,
  distance: THREE.MathUtils.lerp(from.distance, to.distance, share),
  height: THREE.MathUtils.lerp(from.height, to.height, share),
  aim: new THREE.Vector3().lerpVectors(from.aim, to.aim, share),
});

// a shot with its angle turned into a bearing in the arena, for someone facing yaw
const faceShot = ({ angle, distance, height, aim }, yaw) =>
  ({ azimuth: yaw + angle, distance, height, aim: new THREE.Vector3(0, aim, 0) });

const locateEye = ({ x, y, z }, { azimuth, distance, height }) =>
  new THREE.Vector3(x + Math.sin(azimuth) * distance, y + height, z + Math.cos(azimuth) * distance);

// balls: each { pos, radius } in the arena
function isHidden(eye, point, balls) {
  const sight = new THREE.Line3(eye, point), nearest = new THREE.Vector3(), middle = new THREE.Vector3();
  return balls.some(({ pos, radius }) => {
    sight.closestPointToPoint(middle.copy(pos), true, nearest);
    return nearest.distanceTo(middle) < radius;
  });
}

// what can stand in the way of the winner: the rocks not yet broken and the other body
const listBlockers = ({ pos }, rocks) => [
  ...rocks.filter(rock => rock.health > 0),
  { pos: { x: pos.x, y: pos.y + BODY_MIDDLE, z: pos.z }, radius: BODY_SPAN },
];

function pickClosingShot({ pos, yaw }, blockers) {
  const shots = CLOSING_ANGLES.map(angle => faceShot({ ...CLOSING, angle }, yaw));
  const isClear = shot => !isHidden(locateEye(pos, shot), shot.aim.clone().add(pos), blockers);
  return shots.find(isClear) ?? shots[0];
}

// floorAt(x, z): the height of the ground there
export function createStagedCamera(camera, floorAt = () => 0) {
  let closing = null;    // the shots the camera moves between: { from, to }

  function place(pos, shot) {
    const eye = locateEye(pos, shot);
    eye.y = Math.max(eye.y, floorAt(eye.x, eye.z) + GROUND_CLEARANCE);
    camera.position.copy(eye);
    if (camera.zoom !== 1) {    // a punch-in of the chase camera, caught half way
      camera.zoom = 1;
      camera.updateProjectionMatrix();
    }
    camera.lookAt(shot.aim.clone().add(pos));
    camera.updateMatrixWorld();
  }

  // the shot the camera is making now, of someone at pos
  function readShot(pos) {
    const offset = new THREE.Vector3().subVectors(camera.position, pos);
    const ahead = camera.getWorldDirection(new THREE.Vector3());
    return {
      azimuth: Math.atan2(offset.x, offset.z),
      distance: Math.hypot(offset.x, offset.z),
      height: offset.y,
      aim: ahead.multiplyScalar(offset.length()).add(offset),
    };
  }

  // fighter: the sim's; share: how far through their turn, from 0 to 1
  function showEntrance({ pos, yaw }, share, still) {
    const shot = still ? faceShot(ENTRANCE_STILL, yaw)
      : mixShots(faceShot(ENTRANCE_FROM, yaw), faceShot(ENTRANCE_TO, yaw), share);
    place(pos, shot);
  }

  // winner, loser: the sim's; overTicks: since the match had its result. false while the last blow is
  // still to be seen out, and the camera is left to whoever has it
  function closeIn(winner, { loser, rocks, overTicks, still }) {
    if (overTicks < HOLD_TICKS) {
      closing = null;
      return false;
    }
    closing ??= { from: readShot(winner.pos), to: pickClosingShot(winner, listBlockers(loser, rocks)) };
    const share = still ? 1 : THREE.MathUtils.smoothstep(overTicks, HOLD_TICKS, HOLD_TICKS + CLOSE_TICKS);
    place(winner.pos, mixShots(closing.from, closing.to, share));
    return true;
  }

  // entrance: whose turn it is, or null; result: the match's. Returns the fighter the camera was taken
  // for, or null when it is left to whoever has it
  function takeShot({ fighters, entrance, result, rocks, overTicks, still }) {
    if (entrance) {
      const entrant = fighters[entrance.index];
      showEntrance(entrant, entrance.share, still);
      return entrant;
    }
    if (!result || result.winner === null) return null;
    const winner = fighters[result.winner], loser = fighters[1 - result.winner];
    return closeIn(winner, { loser, rocks, overTicks, still }) ? winner : null;
  }
  return { showEntrance, closeIn, takeShot };
}

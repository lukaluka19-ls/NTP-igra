// The camera outside the fight: on each side as it steps up before it, closing in on the
// winner after it, and side on to the two it ended between while the ending is seen again. Nothing here shakes, and with
// reduced motion it cuts instead of moving.

import * as THREE from 'three';

const degrees = THREE.MathUtils.degToRad;

// A shot, by where the eye is from the feet of who it shows: angle to the side of the way they face,
// distance on the ground and height; aim is the height looked at. The mask is flat and further than
// about 25 degrees to the side stands visibly off the face, so the entrance starts inside that and
// drifts round to the front.
const ENTRANCE_FROM = Object.freeze({ angle: degrees(22), distance: 3.9, height: 1.5, aim: 0.9 });
const ENTRANCE_TO = Object.freeze({ angle: degrees(6), distance: 3.4, height: 1.5, aim: 0.9 });
const ENTRANCE_STILL = Object.freeze({ angle: degrees(14), distance: 3.7, height: 1.5, aim: 0.9 });
const ROOM_FOR_ANOTHER = 2;       // metres further off for each more who steps up with the first
// the winner ends between the readings above and the end screen below
const CLOSING = Object.freeze({ distance: 5.2, height: 1.45, aim: 0.83 });
// the first with a clear view; the wider ones show the mask off the face, so only then
const CLOSING_ANGLES = [22, -22, 12, -12, 0, 30, -30, 45, -45, 90, -90, 150, -150].map(degrees);
const BODY_MIDDLE = 1, BODY_SPAN = 0.7;    // the ball the beaten one would fill, standing in the way
const HOLD_TICKS = 45, CLOSE_TICKS = 75;    // the last blow is seen out, then the camera moves in
const GROUND_CLEARANCE = 0.4;
// side on to the two of them: how near at least, how far over and aimed how high above the middle of
// their feet, with room about each, within this share of the half picture
const EXCHANGE = Object.freeze({ nearest: 5.5, height: 0.7, aim: 1.05, room: 1.2, across: 0.75, upright: 0.6 });
const FOLLOWING = 0.08;           // the share of the way round, or in, covered each tick
const STEP_BACK = 1.15, STEPS_BACK = 16;    // further off by this, as often as it takes, while one is not held
const APART = 1;                  // metres on the ground, under which the line between them says nothing
const HELD_FRAME = 0.85;          // with reduced motion the shot holds while both are within this of the middle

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

// what can stand in the way of the winner: the rocks not yet broken and the other bodies
const listBlockers = (others, rocks) => [
  ...rocks.filter(rock => rock.health > 0),
  ...others.map(({ pos }) => ({ pos: { x: pos.x, y: pos.y + BODY_MIDDLE, z: pos.z }, radius: BODY_SPAN })),
];

function pickClosingShot({ pos, yaw }, blockers) {
  const shots = CLOSING_ANGLES.map(angle => faceShot({ ...CLOSING, angle }, yaw));
  const isClear = shot => !isHidden(locateEye(pos, shot), shot.aim.clone().add(pos), blockers);
  return shots.find(isClear) ?? shots[0];
}

const measureApart = (first, second) => ({
  x: second.pos.x - first.pos.x, z: second.pos.z - first.pos.z, rise: Math.abs(second.pos.y - first.pos.y),
  flat: Math.hypot(second.pos.x - first.pos.x, second.pos.z - first.pos.z),
});

const findMiddle = (...fighters) =>
  fighters.reduce((sum, { pos }) => sum.add(pos), new THREE.Vector3()).divideScalar(fighters.length);

// far enough off to hold both, across and upright
function measureExchange({ flat, rise }, { fov, aspect }) {
  const halfHeight = Math.tan(degrees(fov / 2));
  const across = (flat / 2 + EXCHANGE.room) / (halfHeight * aspect * EXCHANGE.across);
  const upright = (rise / 2 + EXCHANGE.room) / (halfHeight * EXCHANGE.upright);
  return Math.max(EXCHANGE.nearest, across, upright);
}

const locateExchangeEye = (middle, azimuth, distance) =>
  locateEye(middle, { azimuth, distance, height: EXCHANGE.aim + EXCHANGE.height });

// the two bearings side on to the line between them
function listSides({ x, z }) {
  const line = Math.atan2(x, z);
  return [line + Math.PI / 2, line - Math.PI / 2];
}

// the side with a clear view of both, to begin with
function pickSide(fighters, apart, camera, rocks) {
  const standing = rocks.filter(rock => rock.health > 0);
  const middle = findMiddle(...fighters), distance = measureExchange(apart, camera);
  const isClear = azimuth => fighters.every(({ pos }) => !isHidden(locateExchangeEye(middle, azimuth, distance),
    new THREE.Vector3(pos.x, pos.y + BODY_MIDDLE, pos.z), standing));
  const sides = listSides(apart);
  return sides.find(isClear) ?? sides[0];
}

// the side it is on already; while one is over the other the line says nothing
function keepSide(azimuth, apart) {
  if (apart.flat < APART) return azimuth;
  const [first, second] = listSides(apart);
  return Math.abs(turnBetween(azimuth, first)) <= Math.abs(turnBetween(azimuth, second)) ? first : second;
}

// floorAt(x, z): the height of the ground there
export function createStagedCamera(camera, floorAt = () => 0) {
  let closing = null;    // the shots the camera moves between: { from, to }
  let exchange = null;   // the shot on both as it is now: { azimuth, distance, middle }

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

  // entrants: the sim's, side by side; share: how far through their turn, from 0 to 1
  function showEntrance(entrants, share, still) {
    const [{ yaw }] = entrants, further = ROOM_FOR_ANOTHER * (entrants.length - 1);
    const shot = still ? faceShot(ENTRANCE_STILL, yaw)
      : mixShots(faceShot(ENTRANCE_FROM, yaw), faceShot(ENTRANCE_TO, yaw), share);
    place(findMiddle(...entrants), { ...shot, distance: shot.distance + further });
  }

  // winner, others: the sim's, others being all the rest; overTicks: since the match had its result. false while the last blow is
  // still to be seen out, and the camera is left to whoever has it
  function closeIn(winner, { others, rocks, overTicks, still }) {
    if (overTicks < HOLD_TICKS) {
      closing = null;
      return false;
    }
    closing ??= { from: readShot(winner.pos), to: pickClosingShot(winner, listBlockers(others, rocks)) };
    const share = still ? 1 : THREE.MathUtils.smoothstep(overTicks, HOLD_TICKS, HOLD_TICKS + CLOSE_TICKS);
    place(winner.pos, mixShots(closing.from, closing.to, share));
    return true;
  }

  const isInFrame = ({ pos }) => {
    const seen = new THREE.Vector3(pos.x, pos.y + BODY_MIDDLE, pos.z).project(camera);
    return Math.abs(seen.x) <= HELD_FRAME && Math.abs(seen.y) <= HELD_FRAME;
  };

  // swings round and closes in gently; the middle it follows as it is, and it backs off at once, as
  // one flung away would else be lost
  function followShot(wanted, ticks) {
    const share = 1 - (1 - FOLLOWING) ** ticks;
    const closer = exchange.distance + (wanted.distance - exchange.distance) * share;
    return {
      azimuth: exchange.azimuth + turnBetween(exchange.azimuth, wanted.azimuth) * share,
      distance: Math.max(wanted.distance, closer),
      middle: wanted.middle,
    };
  }

  function placeExchange({ azimuth, distance, middle }) {
    place(middle, { azimuth, distance, height: EXCHANGE.aim + EXCHANGE.height, aim: new THREE.Vector3(0, EXCHANGE.aim, 0) });
  }

  // from further off, for as long as the one nearer the eye is not held
  function frameExchange(shot, fighters) {
    let { distance } = shot;
    placeExchange(shot);
    for (let step = 0; step < STEPS_BACK && !fighters.every(isInFrame); step++) {
      distance *= STEP_BACK;
      placeExchange({ ...shot, distance });
    }
    return { ...shot, distance };
  }

  // both fighters from the side. ticks: sim ticks since the last call. Returns the middle, as { pos }
  function showExchange(fighters, { rocks, ticks, still }) {
    const apart = measureApart(...fighters);
    const azimuth = exchange ? keepSide(exchange.azimuth, apart) : pickSide(fighters, apart, camera, rocks);
    const wanted = { azimuth, distance: measureExchange(apart, camera), middle: findMiddle(...fighters) };
    if (!exchange) exchange = frameExchange(wanted, fighters);
    else if (!still) exchange = frameExchange(followShot(wanted, ticks), fighters);
    else {
      placeExchange(exchange);
      if (!fighters.every(isInFrame)) exchange = frameExchange(wanted, fighters);
    }
    return { pos: exchange.middle };
  }

  // entrance: whose turn it is, or null; result: the match's; champion: the index of who stands for the
  // winners, or null; isReplay: the ending of the two in finale, their indexes, is being seen again, ticks of it since the last call. Returns what the camera was taken for, as { pos }, or null when it
  // is left to whoever has it
  function takeShot({ fighters, entrance, champion, rocks, overTicks, still, isReplay = false, finale = [0, 1], ticks = 0 }) {
    if (isReplay) return showExchange(finale.map(i => fighters[i]), { rocks, ticks, still });
    exchange = null;
    if (entrance) {
      showEntrance(entrance.entrants.map(i => fighters[i]), entrance.share, still);
      return fighters[entrance.index];
    }
    if (champion === null) return null;
    const winner = fighters[champion], others = fighters.filter(fighter => fighter !== winner);
    return closeIn(winner, { others, rocks, overTicks, still }) ? winner : null;
  }
  return { showEntrance, closeIn, showExchange, takeShot };
}

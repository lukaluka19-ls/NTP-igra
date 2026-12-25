import test from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import { PAD_BUTTONS } from '../../src/tenkaichi/input/bindings.js';
import { createInputReader, createSkipPress, hasSkipPress } from '../../src/tenkaichi/input/readInput.js';
import {
  END_TICKS, INTRO_TICKS, advanceFlight, openFlight, pilotFlight, readEntrance, restartFlight,
} from '../../src/tenkaichi/scenes/flight.js';
import { createFighter, enter } from '../../src/tenkaichi/sim/fighter.js';
import { IDLE_INPUT } from '../../src/tenkaichi/sim/input.js';
import { pickCue } from '../../src/tenkaichi/view/fighter/clips.js';
import { pickPart, restAfterResult } from '../../src/tenkaichi/view/fighter/restAfterResult.js';
import { createStagedCamera } from '../../src/tenkaichi/view/camera/stagedCamera.js';

const open = ({ isBench = false } = {}) => openFlight(['djox', 'rajs'], () => 1, { isTraining: false, isBench });

const run = (flight, ticks) => {
  for (let i = 0; i < ticks; i++) advanceFlight(flight, IDLE_INPUT);
};

test('a flight opens with an entrance, during which the flight runs on and the match stands', () => {
  const flight = open();
  const { timeLeft } = flight.match;
  run(flight, INTRO_TICKS);
  assert.deepStrictEqual([flight.tick, flight.match.tick, flight.match.timeLeft], [INTRO_TICKS, 0, timeLeft]);
  run(flight, 1);
  assert.deepStrictEqual([flight.match.tick, flight.match.timeLeft], [1, timeLeft - 1]);
});

test('the opponent steps up first and then the player, each from the start of their turn', () => {
  const flight = open();
  const turns = [0, INTRO_TICKS / 2 - 1, 1, INTRO_TICKS / 2 - 1, 1].map(ticks => {
    run(flight, ticks);
    const entrance = readEntrance(flight);
    return entrance && [entrance.index, Math.round(entrance.share * 10)];
  });
  assert.deepStrictEqual(turns, [[1, 0], [1, 10], [0, 0], [0, 10], null]);
});

test('the benchmark and a rematch start without an entrance', () => {
  assert.strictEqual(readEntrance(open({ isBench: true })), null);
  const flight = open();
  restartFlight(flight);
  assert.strictEqual(readEntrance(flight), null);
});

// one tick as the scene runs it, with the left mouse button down
function createClicking(flight) {
  const readInput = createInputReader();
  return ({ isFresh, isStalled = false }) => {
    const pressed = isFresh ? { Mouse0: true } : {};
    pilotFlight(flight, () => readInput({ Mouse0: true }, pressed, null), isStalled, { isSkipAsked: hasSkipPress(pressed) });
  };
}

test('a click skips the entrance, and is not a punch, though the button stays down', () => {
  const flight = open();
  const tick = createClicking(flight);
  tick({ isFresh: true });
  assert.deepStrictEqual([readEntrance(flight), flight.match.tick], [null, 0]);
  tick({ isFresh: false });
  assert.deepStrictEqual([flight.match.tick, flight.match.fighters[0].attack], [1, null]);
});

test('nothing skips the entrance while the fight loads or is paused', () => {
  const flight = open();
  const tick = createClicking(flight);
  tick({ isFresh: true, isStalled: true });
  flight.paused = true;
  tick({ isFresh: true });
  assert.strictEqual(flight.introTicks, INTRO_TICKS);
});

test('the pause keys and buttons and M keep their own use, any other press skips', () => {
  for (const code of ['KeyP', 'Escape', 'KeyM']) assert.strictEqual(hasSkipPress({ [code]: true }), false, code);
  for (const code of ['Space', 'Enter', 'KeyW', 'Mouse2']) assert.strictEqual(hasSkipPress({ [code]: true }), true, code);
  assert.deepStrictEqual(PAD_BUTTONS.pause.map(isSkippedByButton), [false, false]);
  assert.deepStrictEqual([0, 2, 12].map(isSkippedByButton), [true, true, true]);
});

const padHolding = (...down) => ({ index: 0, buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: down.includes(i) })) });

function isSkippedByButton(button) {
  const isSkipPress = createSkipPress();
  isSkipPress(padHolding());
  return isSkipPress(padHolding(button));
}

test('the keys the browser and the system use do not skip the entrance', () => {
  const kept = [
    'AltLeft', 'AltRight', 'ControlLeft', 'ControlRight', 'MetaLeft', 'MetaRight', 'OSLeft', 'Tab', 'F1', 'F5', 'F12',
    'AudioVolumeUp', 'AudioVolumeMute', 'VolumeDown', 'MediaPlayPause', 'MediaTrackNext', 'BrowserBack', 'LaunchMail',
  ];
  assert.deepStrictEqual(kept.filter(code => hasSkipPress({ [code]: true })), []);
  assert.strictEqual(hasSkipPress({ KeyF: true }), true);
});

test('a trigger resting pressed does not stop another button from skipping, once for each press', () => {
  const isSkipPress = createSkipPress();
  const asked = [[6], [6], [6, 0], [6, 0], [6], [6, 0]].map(down => isSkipPress(padHolding(...down)));
  assert.deepStrictEqual(asked, [false, false, true, false, false, true]);
});

test('a button already down on a pad just seen does not skip', () => {
  const isSkipPress = createSkipPress();
  assert.deepStrictEqual([isSkipPress(padHolding(0)), isSkipPress(null), isSkipPress(padHolding(0))], [false, false, false]);
});

const standing = (changes = {}) => Object.assign(createFighter('neven', 0, 0), changes);
const inState = (state, y = 0) => {
  const fighter = standing();
  enter(fighter, state);
  fighter.pos.y = y;
  return fighter;
};
const WON = Object.freeze({ winner: 0, by: 'time' }), DRAWN = Object.freeze({ winner: null, by: 'time' });
// the clip the fighter at this index is drawn with
const clipOf = (fighter, index, result, entrants = null) =>
  pickCue(restAfterResult(fighter, result, pickPart(index, index, { entrants, result }))).clip;

test('only whose turn it is in the entrance makes one', () => {
  assert.deepStrictEqual([0, 1].map(index => clipOf(standing(), index, null, [1])), ['idle', 'intro']);
});

test('at the end the winner rejoices and the beaten one slumps, also in the air; a draw rests both', () => {
  assert.deepStrictEqual([0, 1].map(index => clipOf(inState('attack', 8), index, WON)), ['victory', 'defeat']);
  assert.deepStrictEqual([0, 1].map(index => clipOf(inState('hover', 8), index, DRAWN)), ['hover', 'hover']);
});

test('a floored or knocked out loser lies on, a floored winner gets up, a thrown one flies on', () => {
  assert.strictEqual(clipOf(inState('ko'), 1, WON), 'ko');
  assert.strictEqual(clipOf(inState('down'), 1, WON), 'down');
  assert.strictEqual(clipOf(inState('down'), 0, WON), 'victory');
  assert.strictEqual(clipOf(inState('launched', 5), 0, WON), 'launched');
});

const floor = () => 0;
const createCamera = () => new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 500);
const winnerAt = (y, yaw = 0) => ({ pos: { x: 3, y, z: -4 }, yaw });

// where the camera stands behind the other one before it closes in
function placeBehind(camera, { pos }) {
  camera.position.set(pos.x + 6, 4, pos.z + 30);
  camera.lookAt(pos.x, 2, pos.z);
  camera.updateMatrixWorld();
}

// the height in the picture, from 0 at the top to 1 at the bottom
const heightInPicture = (camera, { pos }, above) =>
  (1 - new THREE.Vector3(pos.x, pos.y + above, pos.z).project(camera).y) / 2;

const FAR_OFF = Object.freeze({ pos: { x: 30, y: 0, z: 30 }, yaw: 0 });

function closeIn(winner, { overTicks = END_TICKS, still = false, rocks = [], loser = FAR_OFF } = {}) {
  const camera = createCamera(), staged = createStagedCamera(camera, floor);
  placeBehind(camera, winner);
  const before = camera.position.clone();
  staged.closeIn(winner, { overTicks: END_TICKS / 3, others: [loser], rocks, still });
  staged.closeIn(winner, { overTicks, others: [loser], rocks, still });
  return { camera, before };
}

test('the camera closes in on a winner high in the air, clear of the readings and the end screen', () => {
  for (const y of [0, 39]) {
    const winner = winnerAt(y);
    const { camera } = closeIn(winner);
    const head = heightInPicture(camera, winner, 1.8), feet = heightInPicture(camera, winner, 0);
    // the readings take the top fifth, the end screen the bottom third
    assert.ok(head > 0.22 && feet < 0.7, `at ${y} m: from ${head} to ${feet}`);
    assert.ok(camera.position.z > winner.pos.z, 'seen from behind');
  }
});

test('the last blow is seen out first, and the camera then moves in rather than cutting', () => {
  const winner = winnerAt(0);
  const camera = createCamera(), staged = createStagedCamera(camera, floor);
  placeBehind(camera, winner);
  const before = camera.position.clone();
  const step = overTicks => {
    const tookOver = staged.closeIn(winner, { overTicks, others: [FAR_OFF], rocks: [], still: false });
    return [tookOver, camera.position.distanceTo(before)];
  };
  assert.deepStrictEqual(step(1), [false, 0]);
  let last = before.clone(), longest = 0;
  for (let overTicks = 45; overTicks <= END_TICKS; overTicks++) {
    step(overTicks);
    longest = Math.max(longest, camera.position.distanceTo(last));
    last = camera.position.clone();
  }
  assert.ok(longest > 0 && longest < 2, `jumps ${longest} m in a tick`);
});

test('with reduced motion it cuts straight to the close shot and stays there', () => {
  const winner = winnerAt(10);
  const cut = closeIn(winner, { overTicks: END_TICKS / 3, still: true }).camera.position;
  const later = closeIn(winner, { overTicks: END_TICKS, still: true }).camera.position;
  assert.ok(cut.distanceTo(later) < 1e-9);
  assert.ok(cut.distanceTo(closeIn(winner).camera.position) < 1e-9);
});

test('a rock in the way has the camera close in from another side', () => {
  const winner = winnerAt(0);
  const clear = closeIn(winner).camera.position;
  const middle = clear.clone().add(winner.pos).multiplyScalar(0.5);
  const rock = { pos: { x: middle.x, y: middle.y, z: middle.z }, radius: 1, health: 100 };
  assert.ok(closeIn(winner, { rocks: [rock] }).camera.position.distanceTo(clear) > 1);
  assert.ok(closeIn(winner, { rocks: [{ ...rock, health: 0 }] }).camera.position.distanceTo(clear) < 1e-9);
});

test('the camera does not close in from behind the beaten one, standing right before the winner', () => {
  const winner = winnerAt(0);
  const clear = closeIn(winner).camera.position;
  const loser = { pos: { x: winner.pos.x, y: 0, z: winner.pos.z + 1 }, yaw: Math.PI };
  assert.ok(closeIn(winner, { loser }).camera.position.distanceTo(clear) > 1);
});

test('the entrance looks a fighter in the face, drifting in, and with reduced motion holds still', () => {
  const camera = createCamera(), staged = createStagedCamera(camera, floor);
  const shown = (share, still) => {
    staged.showEntrance([winnerAt(0, Math.PI)], share, still);
    return camera.position.clone();
  };
  const start = shown(0, false), end = shown(1, false);
  assert.ok(start.z < -4 && end.z < -4, 'not in front of one facing -z');
  assert.ok(start.distanceTo(end) > 1);
  assert.strictEqual(shown(0, true).distanceTo(shown(1, true)), 0);
});

test('the shot shows whoever is entering, then the winner once the last blow is seen, else no one', () => {
  const staged = createStagedCamera(createCamera(), floor);
  const fighters = [winnerAt(0), { pos: { x: -10, y: 0, z: 12 }, yaw: Math.PI }];
  const shot = changes => staged.takeShot({ fighters, entrance: null, champion: null, rocks: [], overTicks: 0, still: false, ...changes });
  assert.strictEqual(shot({ entrance: { index: 1, entrants: [1], share: 0 } }), fighters[1]);
  assert.strictEqual(shot({}), null);
  assert.strictEqual(shot({ champion: 1, overTicks: 1 }), null);
  assert.strictEqual(shot({ champion: 1, overTicks: END_TICKS }), fighters[1]);
  assert.strictEqual(shot({ champion: null, overTicks: END_TICKS }), null);
});

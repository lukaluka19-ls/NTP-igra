import test from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import {
  boxTrainingPanel, createComboBoard, createShoutBoard, fillSegments, formatClock, locateArrow, placeAnnouncement,
} from '../../src/tenkaichi/view/hud/hudReadouts.js';

test('health fills three segments of 50, the first one last to empty', () => {
  assert.deepStrictEqual(fillSegments(150), [1, 1, 1]);
  assert.deepStrictEqual(fillSegments(120), [1, 1, 0.4]);
  assert.deepStrictEqual(fillSegments(50), [1, 0, 0]);
  assert.deepStrictEqual(fillSegments(0), [0, 0, 0]);
});

test('the clock counts a started second as a whole one', () => {
  assert.deepStrictEqual([180 * 60, 180 * 60 - 1, 61, 60, 1, 0].map(formatClock), ['3:00', '3:00', '0:02', '0:01', '0:01', '0:00']);
});

test('a combo of two or more is shown with its damage, and stays a moment after it is over', () => {
  const board = createComboBoard();
  const show = (hits, ticks = 1, damage = hits * 3.04) =>
    board.show([{ combo: { hits, damage } }, { combo: { hits: 0, damage: 0 } }], ticks);
  const three = { hits: 3, damage: 9.1 };
  assert.deepStrictEqual(show(1), [null, null]);
  assert.deepStrictEqual(show(3), [three, null]);
  assert.deepStrictEqual(show(0, 59), [three, null]);
  assert.deepStrictEqual(show(0), [null, null]);
  show(4);
  board.clear();
  assert.deepStrictEqual(show(0), [null, null]);
});

test('a move that reports it came off calls out its words over its own side, if it has any', () => {
  const board = createShoutBoard(ability => ({ probaj: 'SIUUUU!' })[ability]);
  const cheer = (fighter, ability) => board.show([{ type: 'cheer', fighter, ability }], [{}, {}], 1);
  assert.deepStrictEqual(cheer(1, 'chair'), [null, null]);
  assert.deepStrictEqual(cheer(1, 'probaj'), [null, 'SIUUUU!']);
});

const TALLEST_LINE = 100;    // the announcer's line as it comes in, at its largest

test('the announcer stays clear of the training panel, however many lines it has', () => {
  for (const lines of [3, 6]) {
    const top = placeAnnouncement(lines) - TALLEST_LINE / 2;
    assert.ok(top >= boxTrainingPanel(lines).bottom, `${lines} lines: the line reaches up to ${top}`);
  }
  assert.strictEqual(placeAnnouncement(0), 224);
});

const SCREEN = { width: 1280, height: 720 };
const BOX = { left: 50, right: 1230, top: 250, bottom: 650 };

// an eye at the origin looking along -z
function createCamera() {
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 100);
  camera.updateMatrixWorld();
  return camera;
}
const locate = (x, y, z) => locateArrow({ x, y, z }, createCamera(), SCREEN, BOX);

test('a point in the picture needs no arrow', () => {
  assert.strictEqual(locate(0, 0, -10), null);
  assert.strictEqual(locate(5, 2, -10), null);
});

test('an arrow sits on the side of the box towards a point out of the picture', () => {
  const right = locate(30, 0, -10), left = locate(-30, 0, -10);
  assert.deepStrictEqual([right.x, right.y], [BOX.right, 360]);
  assert.ok(right.angle === 0, `the arrow points right, not ${right.angle}`);
  assert.deepStrictEqual([left.x, left.y], [BOX.left, 360]);
  const above = locate(0, 30, -10), below = locate(0, -30, -10);
  assert.deepStrictEqual([above.x, above.y, below.x, below.y], [640, BOX.top, 640, BOX.bottom]);
  assert.strictEqual(above.angle, -Math.PI / 2);
});

test('a point behind the eye is pointed at the way it really lies', () => {
  const behindRight = locate(8, 0, 10);
  assert.deepStrictEqual([behindRight.x, behindRight.y], [BOX.right, 360]);
  const dead = locate(0, 0, 10);
  assert.deepStrictEqual([dead.x, dead.y], [640, BOX.bottom]);
});

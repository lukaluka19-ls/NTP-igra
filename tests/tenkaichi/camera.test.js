import test from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import { createChaseCamera } from '../../src/tenkaichi/view/camera/chaseCamera.js';
import { ARENA_RADIUS, CEILING } from '../../src/tenkaichi/sim/tuning.js';

const fighter = (x, y, z, yaw = 0) => ({ pos: { x, y, z }, yaw });
const createLens = () => new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 1500);

function assertBothInFrame(camera, fighters, where) {
  camera.updateMatrixWorld();
  for (const { pos } of fighters) {
    for (const height of [0, 1.8]) {
      const seen = new THREE.Vector3(pos.x, pos.y + height, pos.z).project(camera);
      assert.ok(Math.abs(seen.x) <= 1 && Math.abs(seen.y) <= 1 && seen.z < 1, `${where}: a fighter is at ${seen.x}, ${seen.y}`);
    }
  }
}

const PLACINGS = {
  'level and close': [fighter(0, 0, 0), fighter(0, 0, 1)],
  'level and across the arena': [fighter(0, 0, -ARENA_RADIUS), fighter(0, 0, ARENA_RADIUS)],
  'opponent far above': [fighter(0, 0, 0), fighter(0, CEILING, 3)],
  'opponent straight above': [fighter(0, 0, 0), fighter(0, CEILING, 0)],
  'opponent just above': [fighter(0, 5, 0), fighter(0, 6, 0)],
  'opponent far below': [fighter(0, CEILING, 0), fighter(0, 0, 3)],
  'opponent straight below': [fighter(0, CEILING, 0), fighter(0, 0, 0)],
  'off to another side': [fighter(20, 8, -5, 2.3), fighter(20 + 12 * Math.sin(2.3), 2, -5 + 12 * Math.cos(2.3))],
};

for (const [where, [me, them]] of Object.entries(PLACINGS)) {
  test(`${where}: both are in frame and the camera is above the ground`, () => {
    const camera = createLens();
    createChaseCamera(camera).follow(me, them, 1, true);
    assertBothInFrame(camera, [me, them], where);
    assert.ok(camera.position.y >= 0.5, `camera height ${camera.position.y}`);
  });
}

test('the camera stands behind and above its fighter, looking at the opponent', () => {
  const camera = createLens();
  createChaseCamera(camera).follow(fighter(0, 10, 0), fighter(0, 10, 16), 1, true);
  assert.ok(camera.position.z < -3);
  assert.ok(camera.position.y > 11.5);
  const looking = camera.getWorldDirection(new THREE.Vector3());
  const towards = new THREE.Vector3(0, 11.2, 16).sub(camera.position).normalize();
  assert.ok(looking.angleTo(towards) < 0.05, `off by ${looking.angleTo(towards)}`);
});

test('the camera stays above ground that rises behind the fighter', () => {
  const camera = createLens();
  createChaseCamera(camera, () => 9).follow(fighter(0, 0, 0), fighter(0, 0, 10), 1, true);
  assert.ok(camera.position.y >= 9.5);
});

test('both stay in frame all the while the opponent flies over, and the camera swings after', () => {
  const camera = createLens(), chase = createChaseCamera(camera);
  const me = fighter(0, 0, 0);
  chase.follow(me, fighter(0, 0, 10), 1, false);
  for (let i = 0; i <= 120; i++) {
    const angle = i / 120 * Math.PI;
    const them = fighter(0, 10 * Math.sin(angle), 10 * Math.cos(angle));
    me.yaw = them.pos.z >= 0 ? 0 : Math.PI;
    chase.follow(me, them, 1, false);
    assertBothInFrame(camera, [me, them], `step ${i}`);
  }
});

test('the camera backs away smoothly as the opponent climbs away', () => {
  const camera = createLens(), chase = createChaseCamera(camera);
  const me = fighter(0, 0, 0);
  const distances = [];
  for (let height = 10; height <= CEILING; height += 0.15) {
    chase.follow(me, fighter(0, height, 3), 1, true);
    distances.push(camera.position.length());
  }
  const hops = distances.slice(1).map((distance, i) => Math.abs(distance - distances[i]));
  assert.ok(distances.at(-1) > distances[0] + 10, `from ${distances[0]} to ${distances.at(-1)} m`);
  assert.ok(Math.max(...hops) < 0.3, `hopped ${Math.max(...hops)} m`);
});

function swingAround(still) {
  const camera = createLens(), chase = createChaseCamera(camera);
  chase.follow(fighter(0, 0, 0, 0), fighter(0, 0, 10), 1, still);
  chase.follow(fighter(0, 0, 0, Math.PI / 2), fighter(10, 0, 0), 1, still);
  const afterOneTick = camera.position.clone();
  const settled = createLens();
  createChaseCamera(settled).follow(fighter(0, 0, 0, Math.PI / 2), fighter(10, 0, 0), 1, true);
  return afterOneTick.distanceTo(settled.position);
}

test('the camera swings round smoothly, but jumps there when motion is reduced', () => {
  assert.ok(swingAround(false) > 2);
  assert.ok(swingAround(true) < 1e-9);
});

test('the camera stands further to the side in close quarters, so that the blows are not hidden', () => {
  const measureAside = gap => {
    const camera = createLens();
    createChaseCamera(camera).follow(fighter(0, 0, 0), fighter(0, 0, gap), 1, true);
    return -camera.position.x;    // facing +z, right is -x
  };
  assert.ok(Math.abs(measureAside(1) - 2.6) < 1e-9);
  assert.ok(Math.abs(measureAside(10) - 1) < 1e-9);
});

test('the camera follows the line to the opponent, not the way its fighter happens to face', () => {
  const camera = createLens();
  createChaseCamera(camera).follow(fighter(0, 0, 0, Math.PI), fighter(10, 0, 0), 1, true);
  assert.ok(camera.position.x < -3, `camera at ${camera.position.toArray()}`);
});

test('the camera holds its direction while one fighter is over the other', () => {
  const camera = createLens(), chase = createChaseCamera(camera);
  chase.follow(fighter(0, 0, 0), fighter(10, 0, 0), 1, true);
  chase.follow(fighter(0, 0, 0), fighter(-0.1, 8, 0), 1, true);
  assert.ok(camera.position.x < -3, `camera at ${camera.position.toArray()}`);
});

const flung = (z, state) => ({ ...fighter(0, 12, z), state });

// how far back the camera is after each of the first ticks of an opponent suddenly far away
function backAway(state) {
  const camera = createLens(), chase = createChaseCamera(camera);
  const me = { ...fighter(0, 0, 0), state: 'idle' };
  chase.follow(me, fighter(0, 0, 3), 1, false);
  return [1, 2, 3].map(() => {
    chase.follow(me, flung(3, state), 1, false);
    assertBothInFrame(camera, [me, flung(3, state)], state);
    return camera.position.length();
  });
}

test('the camera eases back while someone is launched or chasing, without losing sight of them', () => {
  const steady = backAway('hover');
  for (const state of ['launched', 'chase']) {
    const eased = backAway(state);
    const lag = steady.map((distance, i) => distance - eased[i]);
    assert.ok(lag[0] > 0.5 && lag[2] < lag[0], `${state}: ${eased} against ${steady}`);
  }
});

function joltedShift(still) {
  const calm = createLens(), shaken = createLens();
  const chases = [calm, shaken].map(camera => createChaseCamera(camera));
  chases[1].react({ type: 'launched' });
  chases.forEach(chase => chase.follow(fighter(0, 0, 0), fighter(0, 0, 10), 1, still));
  return calm.position.distanceTo(shaken.position);
}

test('a heavy blow shakes the camera, but not when motion is reduced', () => {
  assert.ok(joltedShift(false) > 0.02);
  assert.strictEqual(joltedShift(true), 0);
});

test('a jolt left over from the match before does not shake the start of the next', () => {
  const [me, them] = [fighter(0, 0, 0), fighter(0, 0, 8)];
  const startMatch = before => {
    const camera = createLens(), chase = createChaseCamera(camera);
    before(chase);
    chase.react({ type: 'newMatch' });
    chase.follow(me, them, 1, false);
    return camera.position;
  };
  const calm = startMatch(() => {});
  const jolted = startMatch(chase => {
    chase.follow(me, them, 1, false);
    chase.react({ type: 'ko' });
  });
  assert.ok(jolted.distanceTo(calm) < 1e-9, `shaken by ${jolted.distanceTo(calm)} m`);
});

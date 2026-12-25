import test from 'node:test';
import assert from 'node:assert';
import { IDLE_INPUT } from '../../src/tenkaichi/sim/input.js';
import { createMatch, step } from '../../src/tenkaichi/sim/match.js';
import { createRandom } from '../../src/tenkaichi/sim/random.js';
import {
  ACCELERATION, ARENA_RADIUS, BODY_HEIGHT, BODY_RADIUS, CEILING, DASH_RISE_SPEED, DASH_SPEED, FLY_SPEED, MAX_TURN, RISE_SPEED,
  START_GAP,
} from '../../src/tenkaichi/sim/tuning.js';

const SECOND = 60;
const MIN_GAP = 2 * BODY_RADIUS;
const SLACK = 0.001;

const startMatch = (options = {}) => createMatch({ keys: ['djox', 'rajs'], seed: 7, ...options });
const press = changes => ({ ...IDLE_INPUT, ...changes });

function hold(match, ticks, first = {}, second = {}) {
  const inputs = [press(first), press(second)];
  for (let i = 0; i < ticks; i++) step(match, inputs);
}

function place(fighter, x, y, z) {
  fighter.pos = { x, y, z };
}

// between the spines of the two upright capsules, MIN_GAP when they touch
function measureGap({ fighters: [a, b] }) {
  const rise = Math.max(0, Math.abs(b.pos.y - a.pos.y) - (BODY_HEIGHT - MIN_GAP));
  return Math.hypot(b.pos.x - a.pos.x, rise, b.pos.z - a.pos.z);
}
const measureSpeed = ({ vel }) => Math.hypot(vel.x, vel.y, vel.z);
const measureReach = ({ pos }) => Math.hypot(pos.x, pos.z);
const listNumbers = ({ pos, vel, yaw }) => [pos.x, pos.y, pos.z, vel.x, vel.y, vel.z, yaw];

function assertNear(actual, expected, tolerance = 1e-9) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);
}

function assertFacing(fighter, opponent) {
  const towards = Math.atan2(opponent.pos.x - fighter.pos.x, opponent.pos.z - fighter.pos.z);
  assertNear(Math.cos(fighter.yaw - towards), 1);
}

test('the fighters start apart on the ground, facing each other and idle', () => {
  const match = startMatch();
  const [a, b] = match.fighters;
  assert.strictEqual(measureGap(match), START_GAP);
  assert.deepStrictEqual([a.pos.y, b.pos.y, a.state, b.state], [0, 0, 'idle', 'idle']);
  assertFacing(a, b);
  assertFacing(b, a);
});

test('no input leaves both fighters where they are', () => {
  const match = startMatch();
  const before = structuredClone(match.fighters.map(fighter => fighter.pos));
  hold(match, SECOND);
  assert.deepStrictEqual(match.fighters.map(fighter => fighter.pos), before);
  assert.strictEqual(match.tick, SECOND);
});

test('forward closes in on the opponent and back draws away', () => {
  const closing = startMatch(), leaving = startMatch();
  hold(closing, SECOND / 2, { z: 1 });
  hold(leaving, SECOND / 2, { z: -1 });
  assert.ok(measureGap(closing) < START_GAP - 3);
  assert.ok(measureGap(leaving) > START_GAP + 3);
});

test('full speed is reached on the eighth tick', () => {
  const match = startMatch();
  const [a] = match.fighters;
  hold(match, 7, { z: 1 });
  assert.ok(measureSpeed(a) < FLY_SPEED - FLY_SPEED * ACCELERATION / 2);
  hold(match, 1, { z: 1 });
  assertNear(measureSpeed(a), FLY_SPEED);
});

test('at yaw 0 the right hand side is towards negative x', () => {
  const match = startMatch();
  const [a] = match.fighters;
  assert.strictEqual(a.yaw, 0);
  hold(match, 1, { x: 1 });
  assert.ok(a.vel.x < 0);
});

for (const distance of [START_GAP, 2]) {
  test(`circling for two seconds keeps the opponent ${distance} m away`, () => {
    const match = startMatch();
    const [a, b] = match.fighters;
    place(b, 0, 0, a.pos.z + distance);
    for (let i = 0; i < 2 * SECOND; i++) {
      hold(match, 1, { x: 1 });
      assertNear(measureGap(match), distance, distance * 0.05);
      assertFacing(a, b);
    }
    assert.ok(Math.abs(a.yaw) > 0.5);
  });
}

test('two fighters circling at once keep their distance', () => {
  const match = startMatch();
  const [a, b] = match.fighters;
  place(b, 0, 0, a.pos.z + 3);
  hold(match, 2 * SECOND, { x: 1 }, { x: 1 });
  assertNear(measureGap(match), 3, 3 * 0.05);
});

test('a diagonal is no faster than a straight line', () => {
  const match = startMatch();
  hold(match, SECOND / 2, { x: 1, z: -1 });
  assertNear(measureSpeed(match.fighters[0]), FLY_SPEED);
});

test('flying down stops at the ground', () => {
  const match = startMatch();
  const [a] = match.fighters;
  hold(match, SECOND, { y: 1 });
  assertNear(a.vel.y, RISE_SPEED);
  hold(match, 2 * SECOND, { y: -1 });
  assert.deepStrictEqual([a.pos.y, measureSpeed(a), a.state], [0, 0, 'idle']);
});

test('flying up stops at the ceiling', () => {
  const match = startMatch();
  const [a] = match.fighters;
  hold(match, 10 * SECOND, { y: 1 });
  assert.deepStrictEqual([a.pos.y, measureSpeed(a), a.state], [CEILING, 0, 'hover']);
});

test('the arena wall holds a fighter in', () => {
  const match = startMatch();
  const [a] = match.fighters;
  hold(match, 10 * SECOND, { z: -1 });
  assertNear(measureReach(a), ARENA_RADIUS);
});

test('a match can be played in an arena of another size', () => {
  const match = startMatch({ arena: { radius: 12, ceiling: 5 } });
  const [a] = match.fighters;
  hold(match, 10 * SECOND, { z: -1, y: 1 });
  assertNear(measureReach(a), 12);
  assert.strictEqual(a.pos.y, 5);
});

test('a dash is faster than flight', () => {
  const flying = startMatch(), dashing = startMatch();
  hold(flying, SECOND / 2, { z: -1 });
  hold(dashing, SECOND / 2, { z: -1, dash: true });
  assertNear(measureSpeed(dashing.fighters[0]), DASH_SPEED);
  assert.ok(measureGap(dashing) > measureGap(flying) + 5);
});

test('a released dash brakes to a standstill', () => {
  const match = startMatch();
  const [a] = match.fighters;
  hold(match, SECOND / 2, { z: -1, dash: true });
  hold(match, SECOND / 3);
  assert.strictEqual(measureSpeed(a), 0);
});

test('a dash with no direction goes at the opponent', () => {
  const match = startMatch();
  const [a] = match.fighters;
  hold(match, SECOND / 4, { dash: true });
  assertNear(a.vel.z, DASH_SPEED);
  assert.ok(measureGap(match) < START_GAP - 4);
  assert.strictEqual(a.state, 'dash');
});

test('a dash climbs and dives faster, and brakes when released', () => {
  const match = startMatch();
  const [a] = match.fighters;
  hold(match, SECOND / 2, { y: 1, dash: true });
  assertNear(a.vel.y, DASH_RISE_SPEED);
  assert.ok(DASH_RISE_SPEED > RISE_SPEED);
  assert.strictEqual(a.pos.z, -START_GAP / 2);
  hold(match, SECOND / 3);
  assert.strictEqual(measureSpeed(a), 0);
  hold(match, SECOND / 4, { y: -1, dash: true });
  assertNear(a.vel.y, -DASH_RISE_SPEED);
});

test('a dash into the ground is not a dash', () => {
  const match = startMatch();
  const [a] = match.fighters;
  hold(match, SECOND / 4, { y: -1, dash: true });
  assert.deepStrictEqual([a.pos.y, a.state], [0, 'idle']);
});

test('the state follows how a fighter moves', () => {
  const match = startMatch();
  const [a] = match.fighters;
  const seen = [[{ x: 1 }, 'run'], [{ y: 1 }, 'fly'], [{}, 'hover'], [{ z: -1, dash: true }, 'dash'], [{ y: 1, dash: true }, 'dash']];
  for (const [input, state] of seen) {
    hold(match, SECOND / 2, input);
    assert.strictEqual(a.state, state);
  }
});

test('the state age counts from the tick the state began', () => {
  const match = startMatch();
  const [a] = match.fighters;
  hold(match, 1, { z: 1 });
  assert.deepStrictEqual([a.state, a.stateTicks], ['run', 0]);
  hold(match, 5, { z: 1 });
  assert.deepStrictEqual([a.state, a.stateTicks], ['run', 5]);
});

test('two fighters charging each other stop a body apart', () => {
  const match = startMatch();
  hold(match, 3 * SECOND, { z: 1, dash: true }, { z: 1, dash: true });
  assertNear(measureGap(match), MIN_GAP, SLACK);
});

test('a dash cannot push an opponent out of the arena to get through', () => {
  const match = startMatch();
  const [a, b] = match.fighters;
  place(a, 0, 0, ARENA_RADIUS - 8);
  place(b, 0, 0, ARENA_RADIUS);
  hold(match, 2 * SECOND, { z: 1, dash: true });
  assertNear(measureReach(b), ARENA_RADIUS, SLACK);
  assertNear(measureGap(match), MIN_GAP, SLACK);
});

test('flying down onto an opponent does not sink into them', () => {
  const match = startMatch();
  const [a, b] = match.fighters;
  place(a, 0, 5, 0);
  place(b, 0, 0, 0);
  hold(match, 2 * SECOND, { y: -1 });
  assert.strictEqual(b.pos.y, 0);
  assertNear(a.pos.y, BODY_HEIGHT, SLACK);
  assertNear(measureGap(match), MIN_GAP, SLACK);
});

function pickInput(random) {
  const axis = () => Math.floor(random() * 3) - 1;
  return press({ x: axis(), z: axis(), y: axis(), dash: random() < 0.3 });
}

function playAtRandom(match, seed, ticks, check = () => {}) {
  const random = createRandom(seed);
  let inputs;
  for (let i = 0; i < ticks; i++) {
    if (i % 20 === 0) inputs = [pickInput(random), pickInput(random)];
    step(match, inputs);
    check(match);
  }
  return match;
}

test('in a cramped arena the bodies never overlap or leave it', () => {
  const arena = { radius: 2, ceiling: 2 };
  const match = startMatch({ arena });
  place(match.fighters[0], 0, 0, -1);
  place(match.fighters[1], 0, 0, 1);
  playAtRandom(match, 3, 200 * SECOND, () => {
    assert.ok(measureGap(match) >= MIN_GAP - SLACK, `overlap on tick ${match.tick}: ${measureGap(match)}`);
    for (const fighter of match.fighters) {
      assert.ok(measureReach(fighter) <= arena.radius + 1e-9);
      assert.ok(fighter.pos.y >= 0 && fighter.pos.y <= arena.ceiling);
      assert.ok(listNumbers(fighter).every(Number.isFinite));
    }
  });
});

test('the same seed and inputs give an identical match', () => {
  const first = playAtRandom(startMatch(), 11, 20 * SECOND);
  const second = playAtRandom(startMatch(), 11, 20 * SECOND);
  assert.deepStrictEqual(second, first);
  assert.strictEqual(first.seed, 7);
});

test('fighters on the very same spot are pushed apart without NaN', () => {
  const match = startMatch();
  const [a, b] = match.fighters;
  place(a, 5, 0, 5);
  place(b, 5, 0, 5);
  hold(match, 1);
  assertNear(measureGap(match), MIN_GAP, SLACK);
  assert.ok([...listNumbers(a), ...listNumbers(b)].every(Number.isFinite));
});

test('one fighter straight above the other keeps both facing as before', () => {
  const match = startMatch();
  const [a, b] = match.fighters;
  place(a, 5, 0, 5);
  place(b, 5, 8, 5);
  const before = [a.yaw, b.yaw];
  hold(match, 1);
  assert.deepStrictEqual([a.yaw, b.yaw], before);
  hold(match, SECOND, { x: 1 }, { y: 1 });
  assert.ok([...listNumbers(a), ...listNumbers(b)].every(Number.isFinite));
});

test('closing in from above and below does not spin the fighters round', () => {
  const match = startMatch();
  const [a, b] = match.fighters;
  place(a, 0, 0, 0);
  place(b, 0, 8, 0.4);
  const before = [a.yaw, b.yaw];
  let last = before;
  for (let i = 0; i < SECOND; i++) {
    hold(match, 1, { z: 1, dash: true }, { z: 1, dash: true });
    // they fly past one another at different heights and turn round, never faster than MAX_TURN
    assert.ok(Math.abs(a.yaw - last[0]) <= MAX_TURN + 1e-9 && Math.abs(b.yaw - last[1]) <= MAX_TURN + 1e-9);
    last = [a.yaw, b.yaw];
  }
});

test('the seeded random repeats for a seed and stays in [0, 1)', () => {
  const draw = seed => Array.from({ length: 1000 }, createRandom(seed));
  const values = draw(42);
  assert.deepStrictEqual(draw(42), values);
  assert.notDeepStrictEqual(draw(43), values);
  assert.ok(values.every(value => value >= 0 && value < 1));
});

// the sharpest turn of the first fighter in one tick
function measureSharpestTurn(match, input, ticks = SECOND * 2) {
  const [a] = match.fighters;
  let sharpest = 0;
  for (let i = 0; i < ticks; i++) {
    const before = a.yaw;
    hold(match, 1, input);
    sharpest = Math.max(sharpest, Math.abs(Math.atan2(Math.sin(a.yaw - before), Math.cos(a.yaw - before))));
  }
  return sharpest;
}

test('circling an opponent you are touching does not spin you round', () => {
  for (const input of [{ x: 1 }, { x: -1, z: 1 }, { x: 1, dash: true }]) {
    const match = startMatch();
    hold(match, SECOND * 3, { z: 1 });
    assertNear(measureGap(match), 2 * BODY_RADIUS);
    assert.ok(measureSharpestTurn(match, input) <= MAX_TURN + 1e-9);
  }
});

test('passing under the opponent turns you round smoothly', () => {
  for (const input of [{ x: 1 }, { z: 1 }, { z: -1 }]) {
    const match = startMatch();
    const [a, b] = match.fighters;
    Object.assign(b.pos, { x: 0.1, y: 10, z: a.pos.z + 0.2 });
    assert.ok(measureSharpestTurn(match, input) <= MAX_TURN + 1e-9);
  }
});

test('walking into the opponent stops at touching range without pushing them', () => {
  const match = startMatch();
  const [a, b] = match.fighters;
  const stood = { ...b.pos };
  hold(match, SECOND * 3, { z: 1 });
  const rested = { ...a.pos };
  hold(match, SECOND, { z: 1 });
  assertNear(measureGap(match), 2 * BODY_RADIUS);
  assert.deepStrictEqual(b.pos, stood);
  assert.deepStrictEqual([a.pos, a.state], [rested, 'idle']);
});

test('flying over or under the opponent carries you past and turns you to face them', () => {
  for (const [height, y, dash] of [[3, 1, false], [3, 1, true], [0, -1, false]]) {
    const match = startMatch();
    const [a, b] = match.fighters;
    a.pos.y = height;
    if (!height) b.pos.y = 3;
    const sharpest = measureSharpestTurn(match, { z: 1, y, dash }, SECOND * (dash ? 1 : 3));
    assert.ok(a.pos.z > b.pos.z + 2, `still at z ${a.pos.z}`);
    assert.ok(sharpest <= MAX_TURN + 1e-9);
    hold(match, SECOND * 2);
    const towards = Math.atan2(b.pos.x - a.pos.x, b.pos.z - a.pos.z);
    assert.ok(Math.cos(a.yaw - towards) > 0.999, `facing ${a.yaw}, opponent at ${towards}`);
  }
});

test('after passing over, letting go and pressing forward goes back towards the opponent', () => {
  const match = startMatch();
  const [a, b] = match.fighters;
  a.pos.y = 3;
  hold(match, SECOND * 3, { z: 1, y: 1 });
  hold(match, SECOND * 2);
  assert.ok(a.pos.z > b.pos.z);
  const before = measureGap(match);
  hold(match, SECOND / 2, { z: 1 });
  assert.ok(measureGap(match) < before - 2);
});

test('letting go of up while still flying past keeps carrying you on', () => {
  const match = startMatch();
  const [a, b] = match.fighters;
  place(a, 0, 3, b.pos.z - 1.5);
  hold(match, 1, { z: 1, y: 1 });
  assert.strictEqual(a.passing, true);
  const height = a.pos.y;
  hold(match, SECOND, { z: 1 });
  assert.ok(a.pos.z > b.pos.z + 2, `still at z ${a.pos.z}`);
  assert.ok(a.pos.y >= height);
});

for (const [from, height, other] of [['below', 0, 8], ['above', 8, 0]]) {
  test(`forward alone from straight ${from} ends beside the opponent, face to face`, () => {
    const match = startMatch();
    const [a, b] = match.fighters;
    place(a, 0, height, 0);
    place(b, 0, other, 0);
    hold(match, SECOND * 4, { z: 1 });
    assertNear(a.pos.y, b.pos.y, 0.05);
    assertNear(measureGap(match), MIN_GAP, 0.05);
    assertFacing(a, b);
  });
}

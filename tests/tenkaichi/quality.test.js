import test from 'node:test';
import assert from 'node:assert';
import { QUALITY_LEVELS, createQuality, readFixedLevel } from '../../src/tenkaichi/view/rendering/quality.js';
import { createFrameClock } from '../../src/tenkaichi/view/rendering/frameClock.js';

const SMOOTH = 1000 / 60, SLOW = 1000 / 30;

// feeds frames for so many seconds; returns every level the quality went to
function run(quality, seconds, intervalAt) {
  const changes = [];
  for (let time = 0; time < seconds * 1000;) {
    const interval = intervalAt(quality.level());
    if (quality.note(interval)) changes.push(quality.level());
    time += interval;
  }
  return changes;
}

// The times between drawn frames that a screen of so many Hz shows when nothing is late: the sim
// steps 60 times a second and a frame is drawn only on a refresh on which it stepped, so this
// gives the refreshes between one drawing and the next, over one repeat of the pattern.
const PATTERNS = Object.freeze({ 60: [1], 75: [1, 1, 1, 2], 90: [1, 2], 144: [2, 2, 3, 2, 3] });

function createScreen(hertz) {
  const gaps = PATTERNS[hertz].map(refreshes => refreshes * 1000 / hertz);
  let frame = 0;
  return () => gaps[frame++ % gaps.length];
}

// what that screen shows when a picture takes over two sim steps to draw
const OVERLOADED = Object.freeze({ 60: 2000 / 60, 75: 2000 / 75, 90: 3000 / 90, 144: 4000 / 144 });

test('the quality starts at 720p', () => {
  assert.strictEqual(QUALITY_LEVELS[createQuality().level()].height, 720);
});

for (const hertz of Object.keys(PATTERNS)) {
  test(`an unloaded ${hertz} Hz screen keeps its level and rises to the top`, () => {
    assert.deepStrictEqual(run(createQuality(), 60, createScreen(hertz)), [2, 3, 4]);
  });

  test(`a machine on a ${hertz} Hz screen that holds 720p but not 900p settles at 720p`, () => {
    const screen = createScreen(hertz);
    const changes = run(createQuality(), 180, level => (QUALITY_LEVELS[level].height > 720 ? OVERLOADED[hertz] : screen()));
    assert.deepStrictEqual(changes, [2, 1]);
  });
}

test('a second whose frames average over 18.5 ms drops a level, a few slow frames do not', () => {
  const everyTwelfth = createQuality(), everySixth = createQuality();
  let frame = 0;
  assert.deepStrictEqual(run(everyTwelfth, 5, () => (frame++ % 12 === 0 ? SLOW : SMOOTH)), []);
  frame = 0;
  assert.deepStrictEqual(run(everySixth, 1.2, () => (frame++ % 6 === 0 ? SLOW : SMOOTH)), [0]);
  assert.deepStrictEqual(run(createQuality(), 0.9, () => SLOW), []);
  assert.deepStrictEqual(run(createQuality(), 1.2, () => SLOW), [0]);
});

test('ten calm seconds raise a level', () => {
  const quality = createQuality();
  assert.deepStrictEqual(run(quality, 9.9, () => SMOOTH), []);
  assert.deepStrictEqual(run(quality, 0.2, () => SMOOTH), [2]);
});

test('a slow second starts the calm count again', () => {
  const quality = createQuality();
  run(quality, 9, () => SMOOTH);
  run(quality, 1, () => SLOW);
  assert.strictEqual(quality.level(), 0);
  run(quality, 9, () => SMOOTH);
  assert.strictEqual(quality.level(), 0);
  assert.deepStrictEqual(run(quality, 1.2, () => SMOOTH), [1]);
});

test('a single stutter does not make its second slow', () => {
  let frame = 0;
  assert.deepStrictEqual(run(createQuality(), 3, () => (frame++ === 30 ? 400 : SMOOTH)), []);
});

test('a raised level that fails stays off for good', () => {
  const quality = createQuality();
  run(quality, 25, () => SMOOTH);
  assert.strictEqual(quality.level(), 3);
  assert.deepStrictEqual(run(quality, 2.1, () => SLOW), [2, 1]);
  assert.deepStrictEqual(run(quality, 60, () => SMOOTH), []);
});

test('a one-off stall and the time before a rest do not count', () => {
  const quality = createQuality();
  assert.strictEqual(quality.note(3000), false);
  run(quality, 0.9, () => SLOW);
  quality.rest();
  assert.deepStrictEqual(run(quality, 0.5, () => SLOW), []);
});

test('?quality fixes the level, and anything but a level is ignored', () => {
  assert.deepStrictEqual(['0', '3'].map(readFixedLevel), [0, 3]);
  assert.deepStrictEqual([null, '', '5', '-1', '1.5', 'high'].map(readFixedLevel), [null, null, null, null, null, null]);
  const quality = createQuality(3);
  assert.deepStrictEqual(run(quality, 5, () => SLOW), []);
  assert.strictEqual(quality.level(), 3);
});

test('the frame clock measures no interval across a rest, and works out the rate', () => {
  const clock = createFrameClock();
  assert.strictEqual(clock.measure(1000), null);
  for (let frame = 1; frame <= 30; frame++) clock.measure(1000 + frame * SMOOTH);
  assert.strictEqual(clock.rate(), 60);
  clock.rest();
  assert.strictEqual(clock.measure(9000), null);
});

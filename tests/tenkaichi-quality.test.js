import test from 'node:test';
import assert from 'node:assert';
import { QUALITY_LEVELS, createQuality, readFixedLevel } from '../src/tenkaichi/view/quality.js';
import { createFrameClock } from '../src/tenkaichi/view/frameClock.js';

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

test('the quality starts at 720p', () => {
  assert.strictEqual(QUALITY_LEVELS[createQuality().level()].height, 720);
});

test('a second of mostly slow frames drops a level, a few slow frames do not', () => {
  const quality = createQuality();
  let frame = 0;
  assert.deepStrictEqual(run(quality, 5, () => (frame++ % 3 === 0 ? SLOW : SMOOTH)), []);
  assert.deepStrictEqual(run(createQuality(), 0.9, () => SLOW), []);
  assert.deepStrictEqual(run(createQuality(), 1.2, () => SLOW), [0]);
});

test('ten seconds without a slow frame raise a level', () => {
  const quality = createQuality();
  assert.deepStrictEqual(run(quality, 9.9, () => SMOOTH), []);
  assert.deepStrictEqual(run(quality, 0.2, () => SMOOTH), [2]);
});

test('a machine that holds 720p but not 900p settles at 720p', () => {
  const quality = createQuality();
  const changes = run(quality, 180, level => (QUALITY_LEVELS[level].height > 720 ? SLOW : SMOOTH));
  assert.deepStrictEqual(changes, [2, 1]);
});

test('a raised level that fails stays off for good', () => {
  const quality = createQuality();
  run(quality, 25, () => SMOOTH);
  assert.strictEqual(quality.level(), 3);
  assert.deepStrictEqual(run(quality, 2.5, () => SLOW), [2, 1]);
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
  assert.deepStrictEqual([null, '', '4', '-1', '1.5', 'high'].map(readFixedLevel), [null, null, null, null, null, null]);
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

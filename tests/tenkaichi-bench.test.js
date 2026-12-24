import test from 'node:test';
import assert from 'node:assert';
import { createBenchLog, describeReport, isEffectOn } from '../src/tenkaichi/view/bench.js';

const frame = changes => ({ work: 8, interval: 1000 / 60, level: 1, height: 720, triangles: 90000, drawCalls: 30, focused: true, ...changes });

function measure(frames) {
  const log = createBenchLog();
  frames.forEach(log.record);
  return log.report();
}

const many = (count, changes) => Array.from({ length: count }, () => frame(changes));

test('the report gives the middle and the 95th percentile of the frame work, and the peaks drawn', () => {
  const frames = Array.from({ length: 100 }, (_, i) => frame({ work: 100 - i }));
  const report = measure([...frames, frame({ work: 1, triangles: 120000, drawCalls: 44 })]);
  assert.deepStrictEqual([report.workP50, report.workP95, report.triangles, report.drawCalls], [50, 95, 120000, 44]);
});

test('a run passes with p95 work under 14 ms and under 1% of frames later than 25 ms', () => {
  assert.strictEqual(measure([...many(995, {}), ...many(5, { interval: 33 })]).pass, true);
  assert.strictEqual(measure([...many(990, {}), ...many(10, { interval: 33 })]).pass, false);
  assert.strictEqual(measure(many(100, { work: 14 })).pass, false);
});

test('a run in a window that was not in front is not judged', () => {
  const report = measure([...many(10, {}), frame({ focused: false })]);
  assert.strictEqual(report.pass, null);
  assert.match(describeReport(report), /not judged/);
});

test('the time at each quality level is shared out, and the frame after a pause has none', () => {
  const report = measure([frame({ interval: null }), ...many(30, {}), ...many(10, { level: 2, height: 900 })]);
  assert.deepStrictEqual(report.levels.map(({ height, share }) => [height, share.toFixed(2)]), [[720, '0.75'], [900, '0.25']]);
  assert.strictEqual(report.frames, 41);
});

test('the heavy effect runs for two seconds of every five', () => {
  const on = Array.from({ length: 600 }, (_, tick) => tick).filter(isEffectOn);
  assert.strictEqual(on.length, 240);
  assert.deepStrictEqual([isEffectOn(179), isEffectOn(180), isEffectOn(299), isEffectOn(300)], [false, true, true, false]);
});

import test from 'node:test';
import assert from 'node:assert';
import { BENCH_TICKS, createBenchLog, describeReport, isEffectOn, scriptInputs } from '../../src/tenkaichi/view/rendering/bench.js';
import { advanceFlight, createFlight, hasEnded, restartFlight } from '../../src/tenkaichi/scenes/flight.js';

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

test('a run passes with under 1% of frames later than 25 ms, however long their work took', () => {
  const late = { interval: 33 };
  assert.strictEqual(measure([...many(995, {}), ...many(5, late)]).pass, true);
  assert.strictEqual(measure([...many(990, {}), ...many(10, late)]).pass, false);
  assert.strictEqual(measure(many(100, { work: 30 })).pass, true);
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

test('each level has its own 95th percentile of work, and the verdict names the levels', () => {
  const report = measure([...many(20, { work: 6 }), ...many(20, { work: 12, level: 2, height: 900 }), frame({ work: 9, interval: null })]);
  assert.deepStrictEqual(report.levels.map(({ level, workP95 }) => [level, workP95]), [[1, 6], [2, 12]]);
  assert.match(describeReport(report), /^Benchmark at level 1 \(720p\), level 2 \(900p\): passed\./);
});

test('the heavy effect runs for two seconds of every five', () => {
  const on = Array.from({ length: 600 }, (_, tick) => tick).filter(isEffectOn);
  assert.strictEqual(on.length, 240);
  assert.deepStrictEqual([isEffectOn(179), isEffectOn(180), isEffectOn(299), isEffectOn(300)], [false, true, true, false]);
});

// the minute as the scene flies it, with every event and state it goes through
function playScript() {
  const flight = createFlight(['djox', 'rajs']);
  const events = [], states = new Set();
  while (flight.tick < BENCH_TICKS) {
    const [own, rival] = scriptInputs(flight.tick);
    advanceFlight(flight, own, rival);
    events.push(...flight.match.events);
    flight.match.fighters.forEach(fighter => states.add(fighter.state));
    if (hasEnded(flight)) restartFlight(flight);
  }
  return { events, states };
}

test('the scripted minute fights: blows, blocks, launches, shots of both sizes and the big states', () => {
  const { events, states } = playScript();
  const happened = type => events.filter(event => event.type === type);
  assert.deepStrictEqual([...new Set(happened('hit').map(event => event.fighter))].sort(), [0, 1]);
  assert.ok(happened('blocked').length > 0);
  assert.ok(happened('launched').length > 0);
  assert.deepStrictEqual([...new Set(happened('shot').map(event => event.name))].sort(), ['bigShot', 'smallShot']);
  for (const state of ['charge', 'smashCharge', 'smash', 'chase', 'shotCharge', 'block', 'drink', 'fly', 'dash']) {
    assert.ok(states.has(state), state);
  }
});

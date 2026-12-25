// ?3d&bench: the scripted minute of flying and fighting, and what is made of the frames measured in it.

import { IDLE_INPUT } from '../../sim/input.js';

export const BENCH_TICKS = 60 * 60;
const EFFECT_CYCLE = 5 * 60, EFFECT_TICKS = 2 * 60;
const LATE_MS = 25, LATE_LIMIT = 0.01;

// Ways to ask, as functions of the ticks into a step of the script
const idle = () => ({});
const hold = asked => () => asked;
// the button goes down anew every `gap` ticks
const tap = (button, asked = {}, gap = 12) => into => ({ ...asked, [button]: into % gap === 0 });
// goes down on the first tick of the step and stays down
const press = (button, held, asked = {}) => into => ({ ...asked, [button]: into === 0, [held]: true });

const CLOSE_IN = hold({ z: 1, dash: true });
const GUARD = hold({ block: true });
const CHARGE = hold({ charge: true });
const chaseAndHit = into => ({ z: 1, dashTap: into % 16 === 0, melee: into % 16 === 8 });

// fought over and over, as [ticks, the player, the opponent], so that every effect gets its turn
const SCRIPT = [
  [90, CLOSE_IN, idle],
  [110, tap('melee', { z: 1 }), idle],                          // a string that lands
  [60, CLOSE_IN, GUARD],
  [80, tap('melee', { z: 1 }), GUARD],                          // on a guard
  [60, GUARD, CLOSE_IN],
  [90, GUARD, tap('melee', { z: 1 })],
  [90, CLOSE_IN, idle],
  [60, press('melee', 'meleeHeld', { z: 1 }), idle],            // a smash
  [96, chaseAndHit, idle],
  [180, CHARGE, CHARGE],
  [120, tap('shot', { x: 1 }, 30), tap('shot', { x: -1 }, 40)],
  [50, press('shot', 'shotHeld'), idle],                        // the big orb is gathered
  [70, idle, idle],                                             // and let go
  [50, idle, press('shot', 'shotHeld')],
  [70, hold({ x: 1, y: 1 }), idle],
  [70, tap('heal', {}, 200), tap('heal', {}, 200)],
  [120, hold({ x: -1, y: 1 }), hold({ z: -1 })],
  [90, hold({ y: -1, z: -1, dash: true }), hold({ y: -1 })],
];
const SCRIPT_TICKS = SCRIPT.reduce((sum, [ticks]) => sum + ticks, 0);

// the input of the player and of the opponent on a tick of the benchmark
export function scriptInputs(tick) {
  let into = tick % SCRIPT_TICKS;
  const [, ...asks] = SCRIPT.find(([ticks]) => {
    if (into < ticks) return true;
    into -= ticks;
    return false;
  });
  return asks.map(ask => ({ ...IDLE_INPUT, ...ask(into) }));
}

// the last two seconds of every five
export const isEffectOn = tick => tick % EFFECT_CYCLE >= EFFECT_CYCLE - EFFECT_TICKS;

function percentile(values, share) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil(sorted.length * share) - 1)] ?? 0;
}

export function createBenchLog() {
  const works = [], intervals = [], levels = new Map();
  let total = 0, triangles = 0, drawCalls = 0, focused = true;

  function findLevel({ level, height }) {
    if (!levels.has(level)) levels.set(level, { level, height, time: 0, works: [] });
    return levels.get(level);
  }

  // one frame: work in milliseconds; interval, the time since the previous drawn frame (null
  // after a pause), the quality
  // level, the height drawn, what was drawn and whether the window was in front
  function record(frame) {
    const atLevel = findLevel(frame);
    works.push(frame.work);
    atLevel.works.push(frame.work);
    triangles = Math.max(triangles, frame.triangles);
    drawCalls = Math.max(drawCalls, frame.drawCalls);
    focused &&= frame.focused;
    if (frame.interval === null) return;
    total += frame.interval;
    atLevel.time += frame.interval;
    intervals.push(frame.interval);
  }

  const summarizeLevel = ({ level, height, time, works: levelWorks }) =>
    ({ level, height, share: time / Math.max(1, total), workP95: percentile(levelWorks, 0.95) });

  function report() {
    const lateShare = intervals.filter(interval => interval > LATE_MS).length / Math.max(1, intervals.length);
    return {
      frames: works.length,
      seconds: total / 1000,
      workP50: percentile(works, 0.5),
      workP95: percentile(works, 0.95),
      lateShare,
      levels: [...levels.values()].map(summarizeLevel),
      triangles,
      drawCalls,
      focused,
      // a window behind others is throttled by the browser, so its run proves nothing
      // frames are judged by being late alone: how long one took is shown for information
      pass: focused ? lateShare < LATE_LIMIT : null,
    };
  }
  return { record, report };
}

const describeVerdict = pass => {
  if (pass === null) return 'not judged, because the window was not in front';
  return pass ? 'passed' : 'failed';
};
const percent = share => `${(share * 100).toFixed(1)}%`;
const nameLevel = ({ level, height }) => `level ${level} (${height}p)`;
const describeLevel = atLevel => `${nameLevel(atLevel)} ${percent(atLevel.share)} of the time, work p95 ${atLevel.workP95.toFixed(1)} ms`;

export function describeReport(report) {
  return [
    `Benchmark at ${report.levels.map(nameLevel).join(', ')}: ${describeVerdict(report.pass)}.`,
    `Frames later than ${LATE_MS} ms: ${percent(report.lateShare)} (limit ${percent(LATE_LIMIT)}).`,
    `Frame work p50 ${report.workP50.toFixed(1)} ms, p95 ${report.workP95.toFixed(1)} ms, for information.`,
    `Quality: ${report.levels.map(describeLevel).join('; ')}.`,
    `${report.triangles} triangles, ${report.drawCalls} draw calls.`,
  ].join(' ');
}

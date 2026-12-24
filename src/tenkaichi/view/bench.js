// ?3d&bench: the scripted minute of flying, and what is made of the frames measured in it.

import { IDLE_INPUT } from '../sim/input.js';

export const BENCH_TICKS = 60 * 60;
const EFFECT_CYCLE = 5 * 60, EFFECT_TICKS = 2 * 60;
const WORK_LIMIT_MS = 14, LATE_MS = 25, LATE_LIMIT = 0.01;

// flown over and over: [ticks, what is asked for]
const SCRIPT = [
  [120, { z: 1 }],
  [150, { x: 1 }],
  [120, { x: -1, y: 1 }],
  [90, { z: -1 }],
  [60, { z: 1, dash: true }],
  [120, { x: 1, y: -1 }],
  [60, { z: -1, dash: true }],
  [180, {}],
];
const SCRIPT_TICKS = SCRIPT.reduce((sum, [ticks]) => sum + ticks, 0);

export function scriptInput(tick) {
  let left = tick % SCRIPT_TICKS;
  const [, asked] = SCRIPT.find(([ticks]) => (left -= ticks) < 0);
  return { ...IDLE_INPUT, ...asked };
}

// the last two seconds of every five
export const isEffectOn = tick => tick % EFFECT_CYCLE >= EFFECT_CYCLE - EFFECT_TICKS;

const percentile = (sorted, share) => sorted[Math.max(0, Math.ceil(sorted.length * share) - 1)] ?? 0;

export function createBenchLog() {
  const works = [], intervals = [], levels = new Map();
  let triangles = 0, drawCalls = 0, focused = true;

  function noteTime({ level, height, interval }) {
    const spent = levels.get(level) ?? { level, height, time: 0 };
    spent.time += interval;
    levels.set(level, spent);
  }

  // one frame: work and interval in milliseconds (interval is null after a pause), the quality
  // level, the height drawn, what was drawn and whether the window was in front
  function record(frame) {
    works.push(frame.work);
    triangles = Math.max(triangles, frame.triangles);
    drawCalls = Math.max(drawCalls, frame.drawCalls);
    focused &&= frame.focused;
    if (frame.interval === null) return;
    intervals.push(frame.interval);
    noteTime(frame);
  }

  function report() {
    const sorted = [...works].sort((a, b) => a - b);
    const total = intervals.reduce((sum, interval) => sum + interval, 0);
    const workP95 = percentile(sorted, 0.95);
    const lateShare = intervals.filter(interval => interval > LATE_MS).length / Math.max(1, intervals.length);
    return {
      frames: works.length,
      seconds: total / 1000,
      workP50: percentile(sorted, 0.5),
      workP95,
      lateShare,
      levels: [...levels.values()].map(({ level, height, time }) => ({ level, height, share: time / total })),
      triangles,
      drawCalls,
      focused,
      // a window behind others is throttled by the browser, so its run proves nothing
      pass: focused ? workP95 < WORK_LIMIT_MS && lateShare < LATE_LIMIT : null,
    };
  }
  return { record, report };
}

const describeVerdict = pass => {
  if (pass === null) return 'not judged, because the window was not in front';
  return pass ? 'passed' : 'failed';
};
const percent = share => `${(share * 100).toFixed(1)}%`;

export function describeReport(report) {
  const levels = report.levels.map(({ level, height, share }) => `level ${level} (${height}p) ${percent(share)}`);
  return [
    `Benchmark ${describeVerdict(report.pass)}.`,
    `Frame work p50 ${report.workP50.toFixed(1)} ms, p95 ${report.workP95.toFixed(1)} ms (limit ${WORK_LIMIT_MS}).`,
    `Frames later than ${LATE_MS} ms: ${percent(report.lateShare)} (limit ${percent(LATE_LIMIT)}).`,
    `Quality: ${levels.join(', ')}.`,
    `${report.triangles} triangles, ${report.drawCalls} draw calls.`,
  ].join(' ');
}

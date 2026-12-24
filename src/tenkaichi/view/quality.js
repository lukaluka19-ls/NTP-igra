// The level of detail the 3D fight is drawn at. It drops when frames come late and rises again
// after a calm stretch; a level that was raised to and failed stays off until the page reloads.

// cheapest first; height is of the 16:9 picture, when the window is large enough to show it
export const QUALITY_LEVELS = Object.freeze([
  { height: 576, shadowMap: 1024, anisotropy: 2 },
  { height: 720, shadowMap: 1024, anisotropy: 4 },
  { height: 900, shadowMap: 1024, anisotropy: 8 },
  { height: 1080, shadowMap: 2048, anisotropy: 8 },
]);

const START_LEVEL = 1;
const SLOW_MS = 20;                // with vsync, a level that fits shows 16.7
const JUDGED_MS = 1000, CALM_MS = 10000;
const HITCH_MS = 500;              // longer is a one-off stall, which says nothing about the machine's speed

// the level asked for with ?quality=, or null for automatic
export function readFixedLevel(asked) {
  const level = Number(asked);
  return asked?.trim() && QUALITY_LEVELS[level] ? level : null;
}

export function createQuality(fixed = null) {
  const raisedTo = new Set();
  let level = fixed ?? START_LEVEL;
  let highest = QUALITY_LEVELS.length - 1;
  let judged = 0, frames = 0, slowFrames = 0, calm = 0;

  function startJudging() { judged = frames = slowFrames = 0; }

  // forgets the frames so far, as after a pause
  function rest() {
    startJudging();
    calm = 0;
  }

  function lower() {
    if (level === 0) return;
    if (raisedTo.has(level)) highest = level - 1;
    level--;
    rest();
  }

  function raise() {
    if (level >= highest) return;
    level++;
    raisedTo.add(level);
    rest();
  }

  function judge(interval) {
    const isSlow = interval > SLOW_MS;
    calm = isSlow ? 0 : calm + interval;
    judged += interval;
    frames++;
    slowFrames += Number(isSlow);
    if (judged >= JUDGED_MS) {
      if (slowFrames * 2 > frames) lower();
      startJudging();
    }
    if (calm >= CALM_MS) raise();
  }

  // interval: milliseconds since the previous frame. Returns whether the level changed.
  function note(interval) {
    if (fixed !== null || interval > HITCH_MS) return false;
    const before = level;
    judge(interval);
    return level !== before;
  }

  return { level: () => level, note, rest };
}

// The level of detail the 3D fight is drawn at. It drops when frames come late and rises again
// after a calm stretch; a level that was raised to and failed stays off until the page reloads.

// cheapest first; height is of the 16:9 picture, when the window is large enough to show it
export const QUALITY_LEVELS = Object.freeze([
  { height: 576, shadowMap: 1024, anisotropy: 2 },
  { height: 720, shadowMap: 1024, anisotropy: 4 },
  { height: 900, shadowMap: 1024, anisotropy: 8 },
  { height: 1080, shadowMap: 2048, anisotropy: 8 },
  { height: 1440, shadowMap: 4096, anisotropy: 16 },     // for a strong graphics card
]);

const START_LEVEL = 1;
// Frames are drawn only when the sim stepped, so on a screen faster than 60 Hz single intervals
// are uneven (11 and 22 ms at 90 Hz). Their average over a window is 16.7 wherever a level fits.
const SLOW_MEAN_MS = 18.5;
const WINDOW_MS = 999;             // a second, less what adding up 60 frame times loses to rounding
const CALM_WINDOWS = 10;
const LONGEST_COUNTED_MS = 50;     // so that one stutter cannot make a whole window slow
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
  let elapsed = 0, counted = 0, frames = 0, calmWindows = 0;

  function startWindow() { elapsed = counted = frames = 0; }

  // forgets the frames so far, as after a pause
  function rest() {
    startWindow();
    calmWindows = 0;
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

  function judgeWindow() {
    const isSlow = counted / frames > SLOW_MEAN_MS;
    calmWindows = isSlow ? 0 : calmWindows + 1;
    startWindow();
    if (isSlow) lower();
    else if (calmWindows >= CALM_WINDOWS) raise();
  }

  function countFrame(interval) {
    elapsed += interval;
    counted += Math.min(interval, LONGEST_COUNTED_MS);
    frames++;
    if (elapsed >= WINDOW_MS) judgeWindow();
  }

  // interval: milliseconds since the previous frame. Returns whether the level changed.
  function note(interval) {
    if (fixed !== null || interval > HITCH_MS) return false;
    const before = level;
    countFrame(interval);
    return level !== before;
  }

  return { level: () => level, note, rest };
}

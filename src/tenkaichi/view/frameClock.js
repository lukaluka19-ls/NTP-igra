// The time between frames, and the frame rate shown on screen.

const RATE_MS = 500;    // how often the shown rate is worked out anew

export function createFrameClock() {
  let last = null, rate = 0, elapsed = 0, frames = 0;

  function countRate(interval) {
    elapsed += interval;
    frames++;
    if (elapsed < RATE_MS) return;
    rate = Math.round(frames * 1000 / elapsed);
    elapsed = frames = 0;
  }

  // now: milliseconds. Returns the time since the previous frame, or null after a rest.
  function measure(now) {
    const interval = last === null ? null : now - last;
    last = now;
    if (interval !== null) countRate(interval);
    return interval;
  }

  function rest() { last = null; }

  return { measure, rest, rate: () => rate };
}

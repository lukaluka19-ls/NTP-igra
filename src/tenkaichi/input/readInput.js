// Turns what is held on the keyboard and gamepad into the sim's input object, once per tick.

import { IDLE_INPUT } from '../sim/input.js';
import { DOUBLE_TAP_TICKS, KEYS, PAD_BUTTONS, STICK_DEAD_ZONE, TAP_DIRECTIONS } from './bindings.js';

const isAnyOn = (codes, state) => codes.some(code => state[code]);
const isDown = (pad, button) => Boolean(pad?.buttons[button]?.pressed);
const limit = value => Math.min(Math.max(value, -1), 1);

export function findGamepad() {
  const pads = globalThis.navigator?.getGamepads?.() ?? [];
  return [...pads].find(pad => pad?.connected) ?? null;
}

export const wantsToLeave = pad => isDown(pad, PAD_BUTTONS.leave);
export const wantsToResume = pressed => isAnyOn(KEYS.resume, pressed);

// x to the right, z forwards: the stick reports forwards as negative
function readStick(pad) {
  const [across = 0, down = 0] = pad?.axes ?? [];
  const isResting = Math.hypot(across, down) < STICK_DEAD_ZONE;
  return isResting ? { x: 0, z: 0 } : { x: across, z: -down };
}

function readAxes(keys, pad) {
  const stick = readStick(pad);
  const held = (codes, button) => Number(isAnyOn(codes, keys) || isDown(pad, button));
  return {
    x: limit(Number(isAnyOn(KEYS.right, keys)) - Number(isAnyOn(KEYS.left, keys)) + stick.x),
    z: limit(Number(isAnyOn(KEYS.forward, keys)) - Number(isAnyOn(KEYS.back, keys)) + stick.z),
    y: held(KEYS.up, PAD_BUTTONS.up) - held(KEYS.down, PAD_BUTTONS.down),
  };
}

// remembers taps, so a double tap dashes for as long as its direction stays held
function createDoubleTap() {
  const lastTaps = {};
  let tick = 0, dashing = null;

  function noteTap(direction) {
    if (tick - (lastTaps[direction] ?? -Infinity) <= DOUBLE_TAP_TICKS) dashing = direction;
    lastTaps[direction] = tick;
  }

  return function isDashHeld(keys, pressed) {
    TAP_DIRECTIONS.filter(direction => isAnyOn(KEYS[direction], pressed)).forEach(noteTap);
    if (dashing && !isAnyOn(KEYS[dashing], keys)) dashing = null;
    tick++;
    return dashing !== null;
  };
}

export function createInputReader() {
  const isDoubleTapDash = createDoubleTap();
  return function readInput(keys, pressed, pad) {
    const isTapDash = isDoubleTapDash(keys, pressed);
    const dash = isTapDash || isAnyOn(KEYS.dash, keys) || isDown(pad, PAD_BUTTONS.dash);
    return { ...IDLE_INPUT, ...readAxes(keys, pad), dash };
  };
}

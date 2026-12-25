// Turns what is held on the keyboard and gamepad into the sim's input object, once per tick.

import { IDLE_INPUT } from '../sim/input.js';
import {
  DOUBLE_TAP_TICKS, GRID_BUTTONS, KEPT_KEYS, KEYS, MENU_BUTTONS, MENU_SCROLL_AXIS, MENU_STICK_PUSH, PAD_BUTTONS,
  REPLAY_KEPT_KEYS, STICK_DEAD_ZONE, SYSTEM_KEYS, TAP_DIRECTIONS, TITLE_BUTTONS,
} from './bindings.js';

const isAnyOn = (codes, state) => codes.some(code => state[code]);
// a binding of several buttons is down while all of them are
const isDown = (pad, binding) => [binding].flat().every(button => Boolean(pad?.buttons[button]?.pressed));
const limit = value => Math.min(Math.max(value, -1), 1);

// one in the standard layout, which PAD_BUTTONS is written for, before any other
export function findGamepad() {
  const pads = globalThis.navigator?.getGamepads?.() ?? [];
  const connected = [...pads].filter(pad => pad?.connected);
  return connected.find(pad => pad.mapping === 'standard') ?? connected[0] ?? null;
}

export const wantsToLeave = pad => isDown(pad, PAD_BUTTONS.leave);
export const wantsToPause = pressed => isAnyOn(KEYS.pause, pressed);

// any key or mouse button that went down, but those kept for something else
const hasPressBut = (pressed, kept) =>
  Object.keys(pressed).some(code => pressed[code] && !kept.includes(code) && !SYSTEM_KEYS.test(code));
export const hasSkipPress = pressed => hasPressBut(pressed, KEPT_KEYS);
export const hasReplaySkipPress = pressed => hasPressBut(pressed, REPLAY_KEPT_KEYS);

// the numbers of the buttons held, but those kept for something else
const listButtonsBut = (pad, kept) =>
  pad.buttons.flatMap((button, i) => (button.pressed && !kept.includes(i) ? [i] : []));

// true on the tick a button goes down that is not kept, whatever else is held or rests pressed.
// kept: by default those that pause. Ask once per tick.
export function createSkipPress(kept = PAD_BUTTONS.pause) {
  let before = null;      // { index, held } of the pad asked about last
  return function isSkipPress(pad) {
    const now = pad ? { index: pad.index, held: listButtonsBut(pad, kept) } : null;
    const isSamePad = Boolean(now) && before?.index === now.index;
    const isFresh = isSamePad && now.held.some(button => !before.held.includes(button));
    before = now;
    return isFresh;
  };
}

const isAnyDown = (pad, buttons) => buttons.some(button => isDown(pad, button));
export const wantsToPlay = pad => isAnyDown(pad, TITLE_BUTTONS.play);
// axis 0 is across and 1 is down; towards -1: the stick pushed left or up; towards 1: right or down
const isTipped = (pad, axis, towards) => (pad?.axes?.[axis] ?? 0) * towards > MENU_STICK_PUSH;
const isPushed = (pad, towards) => isTipped(pad, 0, towards) || isTipped(pad, 1, towards);

// how far a dialog is asked to scroll, from -1, up, to 1, down, for as long as the stick is held
export function readScroll(pad) {
  const tilt = pad?.axes?.[MENU_SCROLL_AXIS] ?? 0;
  return Math.abs(tilt) < STICK_DEAD_ZONE ? 0 : limit(tilt);
}

const MENU_ASKS = Object.freeze({
  pause: pad => isAnyDown(pad, PAD_BUTTONS.pause),
  confirm: pad => isAnyDown(pad, MENU_BUTTONS.confirm),
  previous: pad => isAnyDown(pad, MENU_BUTTONS.previous) || isPushed(pad, -1),
  next: pad => isAnyDown(pad, MENU_BUTTONS.next) || isPushed(pad, 1),
});

const GRID_ASKS = Object.freeze({
  confirm: pad => isAnyDown(pad, GRID_BUTTONS.confirm),
  back: pad => isAnyDown(pad, GRID_BUTTONS.back),
  size: pad => isAnyDown(pad, GRID_BUTTONS.size),
  arena: pad => isAnyDown(pad, GRID_BUTTONS.arena),
  leave: pad => isAnyDown(pad, GRID_BUTTONS.leave),
  left: pad => isAnyDown(pad, GRID_BUTTONS.left) || isTipped(pad, 0, -1),
  right: pad => isAnyDown(pad, GRID_BUTTONS.right) || isTipped(pad, 0, 1),
  up: pad => isAnyDown(pad, GRID_BUTTONS.up) || isTipped(pad, 1, -1),
  down: pad => isAnyDown(pad, GRID_BUTTONS.down) || isTipped(pad, 1, 1),
});

// Turns "is it down" into "did it just go down": true once, and only on a pad that was seen with it
// up before, so a button held on the way in or resting pressed does nothing. Ask once per tick.
export function createFreshPress(isHeld) {
  let upOn = null;       // index of the pad last seen with it up
  return function isFreshPress(pad) {
    if (!pad) {
      upOn = null;
      return false;
    }
    const held = isHeld(pad);
    const fresh = held && upOn === pad.index;
    upOn = held ? null : pad.index;
    return fresh;
  };
}

function createAskReader(asks) {
  const readers = Object.entries(asks).map(([name, isHeld]) => [name, createFreshPress(isHeld)]);
  return pad => Object.fromEntries(readers.map(([name, isFresh]) => [name, isFresh(pad)]));
}

// What a gamepad asks of the menus or the grid, each true on the tick it goes down. Ask once per tick.
export const createMenuReader = () => createAskReader(MENU_ASKS);
export const createGridReader = () => createAskReader(GRID_ASKS);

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
  let tick = 0, dashing = null, started = false;

  function noteTap(direction) {
    if (tick - (lastTaps[direction] ?? -Infinity) <= DOUBLE_TAP_TICKS) {
      dashing = direction;
      started = true;
    }
    lastTaps[direction] = tick;
  }

  // held: the dash goes on; fresh: a second tap started it on this tick
  return function readDoubleTap(keys, pressed) {
    started = false;
    TAP_DIRECTIONS.filter(direction => isAnyOn(KEYS[direction], pressed)).forEach(noteTap);
    if (dashing && !isAnyOn(KEYS[dashing], keys)) dashing = null;
    tick++;
    return { held: dashing !== null, fresh: started };
  };
}

// the sim's fields each button fills: held while it is down, fresh on the tick it goes down
const BUTTONS = Object.freeze([
  { name: 'melee', held: 'meleeHeld', fresh: 'melee' },
  { name: 'kick', fresh: 'kick' },
  { name: 'shot', held: 'shotHeld', fresh: 'shot' },
  { name: 'charge', held: 'charge' },
  { name: 'block', held: 'block', fresh: 'blockTap' },
  { name: 'dash', held: 'dash', fresh: 'dashTap' },
  { name: 'heal', fresh: 'heal' },
  { name: 'signature', fresh: 'signature' },
  { name: 'super', fresh: 'super' },
  { name: 'nextTarget', fresh: 'nextTarget' },
  { name: 'prevTarget', fresh: 'prevTarget' },
]);

// a key pressed and let go between two ticks is still fresh, though no longer held
function createButton({ name, held, fresh }) {
  const isFreshOnPad = createFreshPress(pad => isDown(pad, PAD_BUTTONS[name]));
  return function readButton(keys, pressed, pad) {
    const isPadFresh = isFreshOnPad(pad);    // asked on every tick, so that it knows when the button was up
    const isHeld = isAnyOn(KEYS[name], keys) || isDown(pad, PAD_BUTTONS[name]);
    const isFresh = isPadFresh || isAnyOn(KEYS[name], pressed);
    return { ...(held && { [held]: isHeld }), ...(fresh && { [fresh]: isFresh }) };
  };
}

const readButtons = (buttons, keys, pressed, pad) => Object.assign({}, ...buttons.map(read => read(keys, pressed, pad)));

export function createInputReader() {
  const readDoubleTap = createDoubleTap();
  const buttons = BUTTONS.map(createButton);
  return function readInput(keys, pressed, pad) {
    const tapDash = readDoubleTap(keys, pressed);
    const asked = readButtons(buttons, keys, pressed, pad);
    const dash = asked.dash || tapDash.held, dashTap = asked.dashTap || tapDash.fresh;
    return { ...IDLE_INPUT, ...readAxes(keys, pad), ...asked, dash, dashTap };
  };
}

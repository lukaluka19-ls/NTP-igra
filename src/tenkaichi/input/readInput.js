// Turns what is held on the keyboard and gamepad into the sim's input object, once per tick.

import { IDLE_INPUT } from '../sim/input.js';
import {
  DOUBLE_TAP_TICKS, KEYS, MENU_BUTTONS, MENU_STICK_PUSH, PAD_BUTTONS, STICK_DEAD_ZONE, TAP_DIRECTIONS,
} from './bindings.js';

const isAnyOn = (codes, state) => codes.some(code => state[code]);
const isDown = (pad, button) => Boolean(pad?.buttons[button]?.pressed);
const limit = value => Math.min(Math.max(value, -1), 1);

// one in the standard layout, which PAD_BUTTONS is written for, before any other
export function findGamepad() {
  const pads = globalThis.navigator?.getGamepads?.() ?? [];
  const connected = [...pads].filter(pad => pad?.connected);
  return connected.find(pad => pad.mapping === 'standard') ?? connected[0] ?? null;
}

export const wantsToLeave = pad => isDown(pad, PAD_BUTTONS.leave);
export const wantsToPause = pressed => isAnyOn(KEYS.pause, pressed);

const isAnyDown = (pad, buttons) => buttons.some(button => isDown(pad, button));
// towards -1: the stick pushed left or up; towards 1: right or down
const isPushed = (pad, towards) => (pad?.axes ?? []).slice(0, 2).some(axis => axis * towards > MENU_STICK_PUSH);

const MENU_ASKS = Object.freeze({
  pause: pad => isAnyDown(pad, PAD_BUTTONS.pause),
  confirm: pad => isAnyDown(pad, MENU_BUTTONS.confirm),
  previous: pad => isAnyDown(pad, MENU_BUTTONS.previous) || isPushed(pad, -1),
  next: pad => isAnyDown(pad, MENU_BUTTONS.next) || isPushed(pad, 1),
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

// What a gamepad asks of the menus, each true on the tick it goes down. Ask once per tick.
export function createMenuReader() {
  const readers = Object.entries(MENU_ASKS).map(([name, isHeld]) => [name, createFreshPress(isHeld)]);
  return pad => Object.fromEntries(readers.map(([name, isFresh]) => [name, isFresh(pad)]));
}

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
  { name: 'shot', held: 'shotHeld', fresh: 'shot' },
  { name: 'charge', held: 'charge' },
  { name: 'block', held: 'block', fresh: 'blockTap' },
  { name: 'dash', held: 'dash', fresh: 'dashTap' },
  { name: 'heal', fresh: 'heal' },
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

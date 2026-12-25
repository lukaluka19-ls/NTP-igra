import test from 'node:test';
import assert from 'node:assert';
import { createFreshPress, createInputReader, createMenuReader, findGamepad, wantsToLeave, wantsToPause } from '../../src/tenkaichi/input/readInput.js';
import { DOUBLE_TAP_TICKS } from '../../src/tenkaichi/input/bindings.js';
import { IDLE_INPUT } from '../../src/tenkaichi/sim/input.js';

const hold = (...codes) => Object.fromEntries(codes.map(code => [code, true]));
const createPad = ({ axes = [0, 0], buttons = [] } = {}) => ({
  connected: true,
  axes,
  buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: buttons.includes(i) })),
});

function createKeyboard() {
  const read = createInputReader();
  const idle = ticks => {
    for (let i = 0; i < ticks; i++) read({}, {}, null);
  };
  const tap = code => read(hold(code), hold(code), null);
  const keep = code => read(hold(code), {}, null);
  return { idle, tap, keep };
}

test('held keys steer towards, round, up and down', () => {
  const read = createInputReader();
  assert.deepStrictEqual(read(hold('KeyW', 'KeyD', 'Space'), {}, null), { ...IDLE_INPUT, x: 1, z: 1, y: 1 });
  assert.deepStrictEqual(read(hold('ArrowDown', 'ArrowLeft', 'KeyC'), {}, null), { ...IDLE_INPUT, x: -1, z: -1, y: -1 });
  assert.deepStrictEqual(read(hold('KeyW', 'KeyS', 'KeyA', 'KeyD'), {}, null), IDLE_INPUT);
});

test('Shift dashes, with or without a direction', () => {
  const read = createInputReader();
  assert.strictEqual(read(hold('ShiftLeft'), {}, null).dash, true);
  assert.strictEqual(read(hold('ShiftRight', 'KeyA'), {}, null).dash, true);
  assert.strictEqual(read(hold('KeyA'), {}, null).dash, false);
});

test('a second tap in time dashes for as long as the direction stays held', () => {
  const { idle, tap, keep } = createKeyboard();
  assert.strictEqual(tap('KeyW').dash, false);
  idle(DOUBLE_TAP_TICKS - 1);
  assert.strictEqual(tap('KeyW').dash, true);
  assert.strictEqual(keep('KeyW').dash, true);
  assert.strictEqual(keep('KeyW').dash, true);
  idle(1);
  assert.strictEqual(keep('KeyW').dash, false);
});

test('a second tap that comes too late does not dash', () => {
  const { idle, tap } = createKeyboard();
  tap('KeyW');
  idle(DOUBLE_TAP_TICKS);
  assert.strictEqual(tap('KeyW').dash, false);
});

test('taps of two different directions are no double tap', () => {
  const { idle, tap } = createKeyboard();
  tap('KeyW');
  idle(2);
  assert.strictEqual(tap('KeyA').dash, false);
});

test('a letter and its arrow are the same direction', () => {
  const { idle, tap } = createKeyboard();
  tap('KeyA');
  idle(2);
  assert.strictEqual(tap('ArrowLeft').dash, true);
});

const BUTTON_FIELDS = ['melee', 'meleeHeld', 'kick', 'shot', 'shotHeld', 'charge', 'block', 'blockTap', 'heal', 'dash', 'dashTap', 'nextTarget', 'prevTarget'];
const listOn = input => BUTTON_FIELDS.filter(field => input[field]).sort();

// which fields are on when the button goes down, and while it stays held
const BUTTONS = [
  { key: 'Mouse0', pad: 2, down: ['melee', 'meleeHeld'], held: ['meleeHeld'] },
  { key: 'KeyJ', pad: 2, down: ['melee', 'meleeHeld'], held: ['meleeHeld'] },
  { key: 'Mouse2', pad: 3, down: ['kick'], held: [] },
  { key: 'KeyK', pad: 3, down: ['kick'], held: [] },
  { key: 'KeyE', pad: 11, down: ['shot', 'shotHeld'], held: ['shotHeld'] },
  { key: 'KeyI', pad: 6, down: ['charge'], held: ['charge'] },
  { key: 'KeyL', pad: 4, down: ['block', 'blockTap'], held: ['block'] },
  { key: 'KeyH', pad: 12, down: ['heal'], held: [] },
  { key: 'ShiftLeft', pad: 5, down: ['dash', 'dashTap'], held: ['dash'] },
  { key: 'Tab', pad: 15, down: ['nextTarget'], held: [] },
  { key: 'KeyQ', pad: 14, down: ['prevTarget'], held: [] },
];

test('every button is fresh on the tick it goes down and held after, on keys and mouse', () => {
  for (const { key, down, held } of BUTTONS) {
    const read = createInputReader();
    assert.deepStrictEqual(listOn(read(hold(key), hold(key), null)), [...down].sort(), key);
    assert.deepStrictEqual(listOn(read(hold(key), {}, null)), held, key);
    assert.deepStrictEqual(listOn(read({}, {}, null)), [], key);
  }
});

test('the gamepad buttons X, Y, R3, LT, LB, RB and the D-pad fill the same fields', () => {
  for (const { pad, down, held } of BUTTONS) {
    const read = createInputReader();
    const padded = { ...createPad({ buttons: [pad] }), index: 0 };
    read({}, {}, { ...createPad(), index: 0 });
    assert.deepStrictEqual(listOn(read({}, {}, padded)), [...down].sort(), `button ${pad}`);
    assert.deepStrictEqual(listOn(read({}, {}, padded)), held, `button ${pad}`);
  }
});

test('a pad button already down when the fight starts is held, not freshly pressed', () => {
  const read = createInputReader();
  const pad = { ...createPad({ buttons: [2, 4] }), index: 0 };
  assert.deepStrictEqual(listOn(read({}, {}, pad)), ['block', 'meleeHeld']);
});

test('a press let go again before the tick still counts', () => {
  const read = createInputReader();
  assert.deepStrictEqual(listOn(read({}, hold('KeyL', 'KeyJ'), null)), ['blockTap', 'melee']);
});

test('a double tap is a fresh dash on the second tap only', () => {
  const { tap, keep } = createKeyboard();
  assert.strictEqual(tap('KeyW').dashTap, false);
  assert.strictEqual(tap('KeyW').dashTap, true);
  assert.strictEqual(keep('KeyW').dashTap, false);
});

test('a browser without gamepads has none, and the keyboard still works', () => {
  assert.strictEqual(findGamepad(), null);
  assert.strictEqual(wantsToLeave(findGamepad()), false);
  assert.deepStrictEqual(createInputReader()({}, {}, findGamepad()), IDLE_INPUT);
});

function plugIn(context, ...pads) {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => pads }, configurable: true });
  context.after(() => Object.defineProperty(globalThis, 'navigator', before));
}

test('empty and unplugged gamepad slots are passed over', context => {
  const plugged = createPad();
  plugIn(context, null, { connected: false }, plugged);
  assert.strictEqual(findGamepad(), plugged);
});

test('a pad in the standard layout is used before one that is not', context => {
  const odd = createPad(), standard = { ...createPad(), mapping: 'standard' };
  plugIn(context, odd, standard);
  assert.strictEqual(findGamepad(), standard);
});

test('a button counts once, when it goes down on a pad that was seen with it up', () => {
  const isFreshPress = createFreshPress(wantsToLeave);
  const down = { ...createPad({ buttons: [8] }), index: 0 }, up = { ...createPad(), index: 0 };
  assert.deepStrictEqual([down, down, up, down, down].map(isFreshPress), [false, false, false, true, false]);
  assert.deepStrictEqual([up, null, down].map(isFreshPress), [false, false, false]);
  assert.deepStrictEqual([up, { ...down, index: 1 }].map(isFreshPress), [false, false]);
});

// what the menus are asked when the pad goes from rest to this
function askMenu(changes) {
  const read = createMenuReader();
  read({ ...createPad(), index: 0 });
  const asked = read({ ...createPad(changes), index: 0 });
  return Object.keys(asked).filter(name => asked[name]);
}

test('P and Escape pause, and so do Start and Back on a pad', () => {
  assert.deepStrictEqual(['KeyP', 'Escape', 'Enter', 'Mouse0'].map(code => wantsToPause(hold(code))), [true, true, false, false]);
  const pausing = Array.from({ length: 16 }, (_, button) => button).filter(button => askMenu({ buttons: [button] }).includes('pause'));
  assert.deepStrictEqual(pausing, [8, 9]);
});

test('in a menu A confirms, and the D-pad or the stick moves', () => {
  assert.deepStrictEqual(askMenu({ buttons: [0] }), ['confirm']);
  assert.deepStrictEqual([12, 14].map(button => askMenu({ buttons: [button] })), [['previous'], ['previous']]);
  assert.deepStrictEqual([13, 15].map(button => askMenu({ buttons: [button] })), [['next'], ['next']]);
  assert.deepStrictEqual([[0, -1], [-1, 0], [0, 1], [1, 0], [0.3, 0.3]].map(axes => askMenu({ axes })),
    [['previous'], ['previous'], ['next'], ['next'], []]);
});

test('the gamepad steers with the left stick, A, B and RB, and Back leaves', () => {
  const read = createInputReader();
  const pad = createPad({ axes: [0.5, -1], buttons: [0, 5] });
  assert.deepStrictEqual(read({}, {}, pad), { ...IDLE_INPUT, x: 0.5, z: 1, y: 1, dash: true });
  assert.strictEqual(read({}, {}, createPad({ buttons: [1] })).y, -1);
  assert.strictEqual(wantsToLeave(createPad({ buttons: [8] })), true);
});

test('a stick at rest moves nothing, and keys add up to no more than full', () => {
  const read = createInputReader();
  assert.deepStrictEqual(read({}, {}, createPad({ axes: [0.1, -0.1] })), IDLE_INPUT);
  assert.strictEqual(read(hold('KeyD'), {}, createPad({ axes: [1, 0] })).x, 1);
});

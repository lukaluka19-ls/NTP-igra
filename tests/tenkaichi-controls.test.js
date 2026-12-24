import test from 'node:test';
import assert from 'node:assert';
import { createInputReader, findGamepad, wantsToLeave } from '../src/tenkaichi/input/readInput.js';
import { DOUBLE_TAP_TICKS } from '../src/tenkaichi/input/bindings.js';
import { IDLE_INPUT } from '../src/tenkaichi/sim/input.js';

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

test('a browser without gamepads has none, and the keyboard still works', () => {
  assert.strictEqual(findGamepad(), null);
  assert.strictEqual(wantsToLeave(findGamepad()), false);
  assert.deepStrictEqual(createInputReader()({}, {}, findGamepad()), IDLE_INPUT);
});

test('empty and unplugged gamepad slots are passed over', context => {
  const plugged = createPad();
  const before = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [null, { connected: false }, plugged] }, configurable: true });
  context.after(() => Object.defineProperty(globalThis, 'navigator', before));
  assert.strictEqual(findGamepad(), plugged);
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

import test from 'node:test';
import assert from 'node:assert';
import { loadGame } from './harness.js';

// iPhones zoom on two quick taps unless the end of the touch is cancelled
function isTouchEndCancelled(isPageElement) {
  const { emit } = loadGame({ globals: { navigator: { maxTouchPoints: 5 } } });
  let cancelled = false;
  const target = { closest: () => (isPageElement ? {} : null) };
  emit('touchend', { target, preventDefault: () => { cancelled = true; } });
  return cancelled;
}

test('quick taps on the game cannot zoom the page', () => {
  assert.strictEqual(isTouchEndCancelled(false), true);
});

test('taps on page buttons and dialogs still click', () => {
  assert.strictEqual(isTouchEndCancelled(true), false);
});

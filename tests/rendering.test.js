import test from 'node:test';
import assert from 'node:assert';
import { startFight } from './harness.js';

// the harness window and canvas are both 1280x720, so the canvas is never resized
test('a fight can be drawn when the canvas already has the right size', () => {
  startFight();
});

test('every kept picture is painted again after the browser lost the canvases', () => {
  const { sandbox, fire, step } = startFight();
  let painted = 0;
  const create = sandbox.document.createElement;
  sandbox.document.createElement = (...args) => { painted++; return create(...args); };
  step(5);
  const usual = painted;
  fire('game', 'contextrestored');
  step();
  assert.ok(painted - usual > 30, `only ${painted - usual} pictures were painted again`);
});

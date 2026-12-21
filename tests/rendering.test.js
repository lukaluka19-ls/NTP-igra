import test from 'node:test';
import { startFight } from './harness.js';

// the harness window and canvas are both 1280x720, so the canvas is never resized
test('a fight can be drawn when the canvas already has the right size', () => {
  startFight();
});

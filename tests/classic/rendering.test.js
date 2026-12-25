import test from 'node:test';
import assert from 'node:assert';
import { loadGame, startFight } from '../harness.js';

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

test('the wall behind a select screen is painted anew after a resize and after the canvases were lost', () => {
  const { sandbox, emit, byId, fire } = loadGame();
  let drawn = [];
  byId('game').getContext('2d').drawImage = image => drawn.push(image);
  // the wall is the first picture of a frame
  function drawWall() {
    drawn = [];
    sandbox.__step();
    return drawn[0];
  }
  sandbox.__go('select');
  const first = drawWall();
  assert.strictEqual(drawWall(), first);
  Object.assign(sandbox, { innerWidth: 2560, innerHeight: 1440 });
  emit('resize');
  const resized = drawWall();
  assert.notStrictEqual(resized, first);
  fire('game', 'contextrestored');
  assert.notStrictEqual(drawWall(), resized);
});

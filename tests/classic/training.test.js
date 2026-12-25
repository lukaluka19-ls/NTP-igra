import test from 'node:test';
import assert from 'node:assert';
import { loadGame } from '../harness.js';

// title -> TRAINING -> pick a fighter and a dummy, all from the keyboard
function startTraining() {
  const game = loadGame();
  const { sandbox, emit } = game;
  const step = (frames = 1) => sandbox.__step(frames);
  const tap = code => {
    emit('keydown', { code, key: code.replace('Key', '').toLowerCase(), repeat: false });
    step();
    emit('keyup', { code });
  };
  sandbox.__go('title');
  tap('KeyT');
  tap('Enter');
  tap('Enter');          // dressed as they are
  tap('Enter');          // any arena
  step(5);
  tap('KeyD');
  tap('Enter');
  step(90);
  const G = sandbox.__game;
  const [player, dummy] = G.fighters;
  return { ...game, G, player, dummy, step, tap };
}

test('training goes straight to a fight against the chosen dummy', () => {
  const { G, sandbox, dummy, player, step } = startTraining();
  assert.strictEqual(sandbox.__app.scene, 'fight');
  assert.strictEqual(G.phase, 'fight');
  assert.notStrictEqual(dummy.char, player.char);
  const time = G.time;
  step(300);
  assert.strictEqual(G.time, time, 'no timer');
});

test('nobody is knocked out, and health and meter come back', () => {
  const { G, player, dummy, tap, step } = startTraining();
  player.x = dummy.x - 90;
  dummy.hp = 2;
  dummy.lastHit = G.frame;      // just hit, so it has not refilled
  tap('KeyJ');
  step(10);
  assert.strictEqual(dummy.hp, 1);
  assert.strictEqual(G.phase, 'fight');
  assert.ok(G.trainingStats.hits >= 1);
  player.meter = 0;
  step(150);
  assert.strictEqual(dummy.hp, 100);
  assert.strictEqual(player.meter, 100);
});

test('T makes the dummy block, and Backspace puts both back', () => {
  const { player, dummy, tap, step } = startTraining();
  tap('KeyT');
  player.x = dummy.x - 90;
  tap('KeyJ');
  step(6);
  assert.strictEqual(dummy.state, 'blockstun');
  step(30);
  player.x -= 300;
  tap('Backspace');
  assert.strictEqual(dummy.x - player.x, 460);
});

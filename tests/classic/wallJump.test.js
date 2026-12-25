// Run with: npm test
import test from 'node:test';
import assert from 'node:assert';
import { startFight } from '../harness.js';

// jumps left into the wall and presses jump again there
function kickOffLeftWall() {
  const game = startFight();
  const { player, opponent, step, down, up, tap, stepUntil } = game;
  player.x = 140;
  opponent.x = 420;
  step();
  down('KeyA');
  tap('KeyW');
  stepUntil(() => player.x <= 70, 30);
  up('KeyA');
  assert.strictEqual(player.state, 'jump');
  tap('KeyW');
  return game;
}

test('jump again against the wall to spring off it and over the opponent', () => {
  const { player, opponent, step, stepUntil } = kickOffLeftWall();
  assert.ok(player.wallJumped, 'it was a wall jump');
  assert.ok(player.vx > 10, 'it heads right, away from the wall');
  stepUntil(() => player.grounded && player.state !== 'jump', 120);
  step(10);
  assert.ok(player.x > opponent.x, 'it landed on the other side of the opponent');
  assert.strictEqual(player.facing, -1, 'and turned round to face him');
  assert.strictEqual(opponent.facing, 1);
});

test('one wall jump per jump, and away from the wall it is still a double jump', () => {
  const { player, step, tap } = kickOffLeftWall();
  step(4);
  tap('KeyW');
  assert.ok(player.airJumped, 'the next press is the double jump');
  assert.ok(player.vx > 10, 'which does not send it back to the wall');
});

import test from 'node:test';
import assert from 'node:assert';
import { startFight } from '../harness.js';

function facingOff() {
  const game = startFight();
  game.player.x = game.opponent.x - 100;
  return game;
}

test('a late press of back is a perfect block', () => {
  const { player, opponent, down, step } = facingOff();
  opponent.startAttack('cross');
  down('KeyA');
  step(20);
  assert.strictEqual(player.hp, 100);
  assert.strictEqual(player.guardMeter, 100, 'no guard drained');
  assert.ok(player.meter > 0, 'meter gained');
});

test('holding back early is an ordinary block that drains the guard', () => {
  const { player, opponent, down, step } = facingOff();
  down('KeyA');
  step(12);
  player.x = opponent.x - 100;
  opponent.startAttack('cross');
  step(12);
  assert.ok(player.hp < 100 && player.hp > 98);
  assert.ok(player.guardMeter < 90);
});

test('an empty guard meter leaves the blocker stunned', () => {
  const { player, opponent, down, step } = facingOff();
  down('KeyA');
  step(12);
  player.x = opponent.x - 100;
  player.guardMeter = 5;
  opponent.startAttack('cross');
  step(20);
  assert.strictEqual(player.state, 'dazed');
  assert.ok(player.guardMeter > 90, 'refilled for next time');
});

test('the camera zooms in up close and out when apart', () => {
  const { G, player, opponent, step } = facingOff();
  step(120);
  assert.ok(G.zoom > 1.15, `near ${G.zoom}`);
  player.x = 500;
  opponent.x = 1400;
  step(60);
  assert.ok(G.zoom < 1.02, `far ${G.zoom}`);
});

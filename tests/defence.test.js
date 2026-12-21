import test from 'node:test';
import assert from 'node:assert';
import { startFight } from './harness.js';

function grabbed() {
  const game = startFight();
  const { player, opponent } = game;
  player.x = opponent.x - 90;
  opponent.startThrow(player);
  return game;
}

test('R in time breaks a throw', () => {
  const { player, opponent, tap, step } = grabbed();
  step(3);
  tap('KeyK');
  step(30);
  assert.strictEqual(player.hp, 100);
  assert.ok(Math.abs(opponent.x - player.x) > 150, 'pushed apart');
});

test('R too late does not', () => {
  const { player, tap, step } = grabbed();
  step(13);
  tap('KeyK');
  step(30);
  assert.ok(player.hp < 100);
});

function knockedDown() {
  const game = startFight();
  const { player, opponent } = game;
  player.x = opponent.x - 120;
  player.setState('down');
  return game;
}

test('holding back rolls away while getting up', () => {
  const { player, down, step, stepUntil } = knockedDown();
  const start = player.x;
  down('KeyA');
  stepUntil(() => player.state === 'roll', 70);
  assert.ok(player.invuln());
  step(30);
  assert.ok(start - player.x > 150, `rolled ${start - player.x}`);
});

test('holding down stays on the floor longer, but not forever', () => {
  const { player, down, step, stepUntil } = knockedDown();
  down('KeyS');
  step(80);
  assert.strictEqual(player.state, 'down');
  stepUntil(() => player.state !== 'down', 30);
});

test('each height of hit has its own reaction', () => {
  for (const [move, pose] of [['jab', 'hit'], ['bodykick', 'hitMid']]) {
    const { player, opponent, stepUntil } = startFight();
    player.x = opponent.x - 100;
    player.startAttack(move);
    stepUntil(() => opponent.state === 'hit', 30);
    assert.strictEqual(opponent.hitPose, pose);
  }
});

test('a heavy kick freezes longer than a jab', () => {
  const freeze = move => {
    const { G, player, opponent, stepUntil } = startFight();
    player.x = opponent.x - 110;
    player.startAttack(move);
    stepUntil(() => G.hitstop > 0, 30);
    return G.hitstop;
  };
  assert.ok(freeze('roundhouse') > freeze('jab') * 2);
});

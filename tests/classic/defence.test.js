import test from 'node:test';
import assert from 'node:assert';
import { startFight } from '../harness.js';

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

test('crouching and a double tap rolls through the opponent', () => {
  const { player, opponent, down, tap, step, stepUntil } = startFight();
  player.x = opponent.x - 110;
  down('KeyS');
  step(3);
  tap('KeyD');
  step(2);
  tap('KeyD');
  assert.strictEqual(player.state, 'dodge');
  assert.ok(player.invuln());
  stepUntil(() => player.state === 'dodgeend', 40);
  assert.ok(player.x > opponent.x, 'came out on the other side');
  assert.ok(!player.invuln(), 'open while getting up');
});

for (const [name, stun] of [['Zoki', 150], ['Kosmajac', 180], ['a broken guard', 90]]) {
  test(`no break away while stunned by ${name}`, () => {
    const { player, opponent, tap, step } = startFight();
    player.x = opponent.x - 100;
    player.meter = 100;
    player.setState('dazed');
    player.stun = stun;
    tap('KeyQ');
    step(5);
    assert.strictEqual(player.state, 'dazed');
    assert.strictEqual(player.meter, 100);
  });
}

test('a stunned fighter cannot break a throw', () => {
  const { player, opponent, tap, step } = startFight();
  player.x = opponent.x - 90;
  player.setState('dazed');
  player.stun = 100;
  opponent.startThrow(player);
  step(3);
  tap('KeyK');
  step(30);
  assert.ok(player.hp < 100);
});

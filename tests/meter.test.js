import test from 'node:test';
import assert from 'node:assert';
import { startFight } from './harness.js';

function closeFight(options) {
  const game = startFight(options);
  game.player.x = game.opponent.x - 90;
  game.opponent.armor = 0;
  return game;
}

// clicks the string one button at a time
function click({ tap, step }, string) {
  for (const button of string) {
    tap(button === 'L' ? 'KeyJ' : 'KeyK');
    step(2);
  }
}

test('being hit fills the meter faster than hitting', () => {
  const { player, opponent, tap, step } = closeFight();
  tap('KeyJ');
  step(10);
  assert.ok(player.meter > 0, 'the attacker gained some');
  assert.ok(opponent.meter > player.meter, 'the defender gained more');
});

test('half a meter buys the signature, a full one the super', () => {
  for (const [meter, string, superMove, left] of [[50, 'LRRL', false, 0], [100, 'RLLR', true, 0]]) {
    const game = closeFight();
    const { player, opponent, stepUntil } = game;
    player.x = opponent.x - 400;
    player.meter = meter;
    click(game, string);
    stepUntil(() => player.state === 'sig');
    assert.strictEqual(player.superMove, superMove);
    assert.strictEqual(player.meter, left);
  }
});

test('the signature needs meter', () => {
  const game = closeFight();
  game.player.x = game.opponent.x - 400;
  game.player.meter = 49;
  click(game, 'LRRL');
  game.step(30);
  assert.notStrictEqual(game.player.state, 'sig');
});

test('the super is its own move', () => {
  const { player, opponent, step } = closeFight();
  player.x = opponent.x - 150;
  player.startSig(true);
  step(200);
  assert.ok(Math.abs(100 - opponent.hp - 28) < 0.2, `did ${100 - opponent.hp}`);
});

test('break away frees a fighter being hit and knocks the attacker back', () => {
  const { player, opponent, tap, step, stepUntil } = closeFight();
  player.meter = 40;
  opponent.startAttack('jab');
  stepUntil(() => player.state === 'hit');
  tap('KeyQ');
  stepUntil(() => opponent.state === 'fall', 20);
  assert.notStrictEqual(player.state, 'hit');
  assert.ok(player.meter < 40);
  const gap = opponent.x - player.x;
  step(30);
  assert.ok(opponent.x - player.x > gap + 100, 'there is room now');
});

test('break away needs meter', () => {
  const { player, opponent, tap, step, stepUntil } = closeFight();
  opponent.startAttack('jab');
  stepUntil(() => player.state === 'hit');
  tap('KeyQ');
  step(5);
  assert.notStrictEqual(opponent.state, 'fall');
});

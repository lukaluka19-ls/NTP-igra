import test from 'node:test';
import assert from 'node:assert';
import { startFight } from '../harness.js';

function startCloseFight() {
  const game = startFight();
  game.player.x = game.opponent.x - 90;
  return game;
}

test('mashing punch knocks the opponent out of the combo on the fourth hit', () => {
  const { opponent, tap, step } = startCloseFight();
  let hits = 0;
  for (let i = 0; i < 60 && opponent.state !== 'down'; i++) {
    const before = opponent.hp;
    tap('KeyJ');
    step(3);
    if (opponent.hp < before) hits++;
  }
  assert.strictEqual(opponent.state, 'down');
  assert.strictEqual(hits, 4);
});

test('holding back blocks a punch that lands as the stun ends', () => {
  const { player, opponent, step } = startCloseFight();
  opponent.setState('hit');
  opponent.stun = 1;
  opponent.controller.read = () => ({ right: true });
  player.startAttack('jab');
  player.attack.f = player.attack.startup - 1;
  step(2);
  assert.strictEqual(opponent.state, 'blockstun');
});

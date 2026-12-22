import test from 'node:test';
import assert from 'node:assert';
import { startFight } from './harness.js';

const DJOX = 2;

function startSpin(distance = 100) {
  const game = startFight({ p1: DJOX, cpu: 0 });
  game.player.x = game.opponent.x - distance;
  game.player.startSig();
  return game;
}

// what the opponent's controller asks for from now on, for one frame only
function pressOnce(opponent, buttons) {
  let pressed = false;
  opponent.controller.read = () => {
    if (pressed) return {};
    pressed = true;
    return buttons;
  };
}

test('Djox can walk while he spins', () => {
  const { player, step, down } = startSpin(400);
  const start = player.x;
  down('KeyD');
  step(40);
  assert.strictEqual(player.state, 'sig');
  assert.ok(player.x > start + 100, `moved ${player.x - start}`);
});

test('the spin hits again and again', () => {
  const { opponent, step } = startSpin();
  let hits = 0;
  for (let i = 0; i < 300; i++) {
    const before = opponent.hp;
    step();
    if (opponent.hp < before) hits++;
  }
  assert.strictEqual(hits, 7);
});

test('a punch hurts Djox but does not stop the spin', () => {
  const { player, opponent, step } = startSpin();
  step(5);
  pressOnce(opponent, { lp: true });
  step(12);
  assert.ok(player.hp < 100, 'the punch landed');
  assert.strictEqual(player.state, 'sig');
});

test('nothing knocks Djox down or burns him while he spins', () => {
  const { player, opponent, step } = startSpin();
  step(5);
  pressOnce(opponent, { down: true, tDown: true, rp: true });
  player.burn = 0;
  step(40);
  assert.ok(player.hp < 100, 'the sweep landed');
  assert.strictEqual(player.state, 'sig');
  assert.strictEqual(player.burn, 0);
});

test('holding back blocks the spin', () => {
  const { opponent, stepUntil } = startSpin();
  opponent.controller.read = () => ({ right: true });
  stepUntil(() => opponent.state === 'blockstun', 40);
});

test('walking into him does not push Djox', () => {
  const { player, opponent, step } = startSpin(100);
  const start = player.x;
  opponent.controller.read = () => ({ left: true });
  step(30);
  assert.strictEqual(player.x, start);
});

test('the hit that wins the match does not also finish off the loser', () => {
  const { G, player, opponent, step } = startSpin();
  G.wins[0] = 1;
  opponent.armor = 0;
  opponent.hp = 1;
  step(400);
  assert.strictEqual(G.phase, 'finish');
  assert.strictEqual(opponent.state, 'dizzy');
  assert.notStrictEqual(player.state, 'sig');
});

test('Djox takes half damage while he spins', () => {
  const { player, opponent, step } = startSpin();
  player.armor = 0;
  step(5);
  pressOnce(opponent, { lp: true });
  step(12);
  assert.strictEqual(100 - player.hp, 2);      // a jab does 4
});

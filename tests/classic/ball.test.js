import test from 'node:test';
import assert from 'node:assert';
import { startFight, loadGame } from '../harness.js';

const KARE = loadGame().sandbox.__chars.findIndex(c => c.name === 'Kare');

function kicked(distance = 450) {
  const game = startFight({ p1: KARE, cpu: 0 });
  const { player, opponent, step } = game;
  player.x = opponent.x - distance;
  player.startSig();
  step(18);
  const ball = () => game.G.projectiles.find(p => p.kind === 'football');
  assert.ok(ball());
  return { ...game, ball };
}

test('the ball hits, bounces back and stays in play', () => {
  const { opponent, ball, step } = kicked();
  step(45);
  assert.ok(opponent.hp < 100);
  assert.ok(ball(), 'still there');
});

test('it is gone after five seconds', () => {
  const { ball, step } = kicked(900);
  step(400);
  assert.strictEqual(ball(), undefined);
});

test('Kare can kick it again', () => {
  const { player, ball, step } = kicked(900);
  step(10);
  Object.assign(ball(), { x: player.x + 90, y: 450, vx: 0, vy: 0, g: 0 });
  player.startAttack('jab');
  step(8);
  assert.ok(ball().vx >= 18, `speed ${ball().vx}`);
});

test('the opponent can send it back at Kare', () => {
  const { player, opponent, ball, step } = kicked(400);
  Object.assign(ball(), { x: opponent.x - 90, y: 450, vx: 0, vy: 0, g: 0 });
  opponent.startAttack('jab');
  step(8);
  assert.ok(ball().vx < 0, 'sent back');
  assert.strictEqual(opponent.hp, 100);
  Object.assign(ball(), { x: player.x + 60, y: 500, vx: -18 });
  step(3);
  assert.ok(player.hp < 100, 'Kare is hit by it');
});

test('after a hit it is harmless until struck, and the second hit is the last', () => {
  const { player, opponent, ball, step } = kicked();
  step(45);
  const { hp } = opponent;
  assert.ok(Math.abs(100 - hp - 10) < 0.2);
  Object.assign(ball(), { x: opponent.x, y: 500 });
  step(10);
  assert.strictEqual(opponent.hp, hp);
  step(60);
  Object.assign(ball(), { x: player.x + 90, y: 450, vx: 0, vy: 0, g: 0 });
  player.startAttack('jab');
  step(8);
  Object.assign(ball(), { x: opponent.x - 40, y: 500, vx: 18 });
  let staggered = false;
  for (let i = 0; i < 20; i++) {
    step();
    staggered ||= opponent.state === 'hit';
  }
  assert.ok(staggered, 'the second hit staggers');
  assert.strictEqual(opponent.hp, hp, 'and does no more damage');
  assert.strictEqual(ball(), undefined);
});

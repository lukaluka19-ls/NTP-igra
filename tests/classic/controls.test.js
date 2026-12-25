// Run with: npm test
import test from 'node:test';
import assert from 'node:assert';
import { startFight, loadGame } from '../harness.js';

test('a punch pressed during hit-stop is not lost', () => {
  const { G, player, step, tap, stepUntil, attackName } = startFight();
  tap('KeyJ');
  player.attack.hit = true;
  G.hitstop = 8;
  tap('KeyK');
  step(10);
  stepUntil(() => attackName() === 'cross', 10);
});

test('S held when clicking gives an uppercut even if released before it starts', () => {
  const { down, up, tap, stepUntil, attackName } = startFight();
  tap('KeyK');
  down('KeyS');
  tap('KeyJ');
  up('KeyS');
  stepUntil(() => attackName() === 'uppercut');
});

test('a jump tapped during recovery happens as soon as the move ends', () => {
  const { player, step, tap, stepUntil } = startFight();
  tap('KeyK');
  stepUntil(() => player.attack.f >= player.attack.startup + player.attack.active + player.attack.recover - 4);
  tap('KeyW');
  step(6);
  assert.strictEqual(player.state, 'jump');
});

test('a double tap made during recovery still dashes', () => {
  const { player, step, tap, stepUntil } = startFight();
  tap('KeyK');
  stepUntil(() => player.attack.f >= player.attack.startup + player.attack.active + player.attack.recover - 5);
  tap('KeyD');
  step();
  tap('KeyD');
  stepUntil(() => player.state === 'run', 6);
});

test('a direction pressed just after jumping still steers the jump', () => {
  const { player, step, down, tap } = startFight();
  tap('KeyW');
  step();
  down('KeyD');
  step(2);
  assert.ok(player.vx > 0);
});

test('a press that waited too long is dropped instead of firing late', () => {
  const { player, step, tap } = startFight();
  player.setState('hit');
  player.stun = 40;
  tap('KeyJ');
  step(60);
  assert.strictEqual(player.attack, null);
  assert.strictEqual(player.state, 'idle');
});

test('a click in the black bars around the canvas still punches', () => {
  const { emit, step, attackName } = startFight();
  emit('mousedown', { button: 0, clientX: -50, clientY: 300 });
  step();
  assert.strictEqual(attackName(), 'jab');
});

test('a tap on a phone presses a button on the canvas once, though the phone repeats it as a click', () => {
  const { sandbox, emit, fire } = loadGame();
  sandbox.__go('title');
  fire('titlePlay', 'click');
  sandbox.__step(1);
  assert.strictEqual(sandbox.__app.scene, 'select');
  // the Back button of the select screen
  const tap = { button: 0, clientX: 70, clientY: 40 };
  emit('pointerdown', { ...tap, pointerType: 'touch', timeStamp: 5000 });
  sandbox.__step(1);
  assert.strictEqual(sandbox.__app.scene, 'title');
  sandbox.__go('select');
  emit('mousedown', { ...tap, type: 'mousedown', timeStamp: 5300 });
  sandbox.__step(1);
  assert.strictEqual(sandbox.__app.scene, 'select', 'the repeated click did not press Back again');
});

test('slightly uneven display frames still run exactly one game step each', () => {
  const { G, frames } = startFight();
  let now = 1000;
  const present = elapsed => {
    now += elapsed;
    frames.shift()(now);
  };
  present(16.67);
  for (const elapsed of [...Array(40).fill(16.2), ...Array(40).fill(17.1)]) {
    const before = G.frame;
    present(elapsed);
    assert.strictEqual(G.frame - before, 1);
  }
});

// the shortest gap between scheduled notes is the length of one music step
function measureMusicStep({ music }) {
  music.noteTimes.length = 0;
  music.context.currentTime += 2;
  music.tick();
  const times = [...new Set(music.noteTimes)].sort((a, b) => a - b);
  return Math.min(...times.slice(1).map((time, i) => time - times[i]));
}
const assertStep = (game, beatsPerMinute) => assert.ok(Math.abs(measureMusicStep(game) - 60 / beatsPerMinute / 4) < 1e-6);

test('fight music speeds up while a fighter is low on health', () => {
  const game = startFight();
  assertStep(game, 144);
  game.opponent.hp = 25;
  assertStep(game, 144 * 1.15);
});

test('fight music speeds up in the deciding round', () => {
  const game = startFight();
  game.G.wins = [1, 1];
  assertStep(game, 144 * 1.15);
});

test('only a round being fought speeds the music up', () => {
  const game = startFight();
  game.tap('KeyZ');    // unlocks sound, so that the title screen starts its own music
  game.G.wins = [1, 1];
  game.G.phase = 'ko';
  assertStep(game, 144);
  game.G.phase = 'fight';
  game.sandbox.__go('title');
  assertStep(game, 92 / 2);    // the title music's closest notes are two steps apart
});

test('jump can be pressed once more in the air, and only once', () => {
  const { player, tap, step, stepUntil } = startFight();
  const rise = () => { const before = player.y; step(2); return player.y < before; };
  tap('KeyW');
  stepUntil(() => player.vy > 0, 40);
  tap('KeyW');
  assert.ok(rise(), 'the second press goes up again');
  stepUntil(() => player.vy > 0, 40);
  tap('KeyW');
  assert.ok(!rise(), 'the third does nothing');
  stepUntil(() => player.grounded && player.state === 'idle', 90);
  assert.strictEqual(player.airJumped, true);
});

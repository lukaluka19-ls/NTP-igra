import test from 'node:test';
import assert from 'node:assert';
import { startFight } from '../harness.js';

const ROSTER = ['Zebi', 'Slavko', 'Djox', 'Gari', 'Luka', 'Saki', 'Dragan', 'Ludaja', 'Zoki', 'Kosmajac', 'Kare', 'Mare', 'Kumara', 'Neven', 'Mirta', 'Kofi', 'Rajs', 'Vladimir'];

// the named fighter starts the super from that far away
function castSuper(name, distance = 400) {
  const p1 = ROSTER.indexOf(name);
  const game = startFight({ p1, cpu: p1 === 0 ? 1 : 0 });
  const { player, opponent } = game;
  player.x = opponent.x - distance;
  player.startSig(true);
  return game;
}

const hold = (opponent, buttons) => { opponent.controller.read = () => buttons(); };
// the dummy stands to the right, so right is away
const blockHigh = () => ({ right: true });
const blockLow = () => ({ right: true, down: true });

// these supers power up their user instead of hitting
const POWER_UPS = ['Neven', 'Mirta', 'Kofi'];

test('every super reaches an opponent who does nothing', () => {
  for (const name of ROSTER.filter(n => !POWER_UPS.includes(n))) {
    const { player, opponent, step } = castSuper(name, name === 'Djox' ? 100 : 400);
    step(500);
    assert.ok(opponent.hp < 100, name);
    assert.strictEqual(player.grab, null, name);
    assert.notStrictEqual(player.state, 'sig', name);
    assert.notStrictEqual(opponent.state, 'held', name);
  }
});

test('the power-up supers power up their user', () => {
  for (const name of POWER_UPS) {
    const { player, step } = castSuper(name);
    step(120);
    assert.ok(player.buff > 0, name);
    assert.notStrictEqual(player.state, 'sig', name);
  }
});

test('the penalty goes high unless down is held, and only the matching block stops it', () => {
  for (const [aimDown, guard, blocked] of [[false, blockHigh, true], [false, blockLow, false], [true, blockLow, true], [true, blockHigh, false]]) {
    const { player, opponent, step } = castSuper('Gari');
    hold(opponent, guard);
    player.controller = { isHuman: false, read: () => ({ down: aimDown }) };
    step(120);
    assert.strictEqual(100 - opponent.hp < 10, blocked, `down ${aimDown}, lost ${100 - opponent.hp}`);
  }
});

test("Vladimir's bill knocks down, and can be blocked", () => {
  const open = castSuper('Vladimir');
  open.stepUntil(() => open.opponent.hp < 100, 150);
  assert.strictEqual(open.opponent.state, 'fall');
  assert.ok(Math.abs(100 - open.opponent.hp - 20) < 0.2, `did ${100 - open.opponent.hp} damage`);
  const guarded = castSuper('Vladimir');
  hold(guarded.opponent, blockHigh);
  guarded.step(150);
  assert.ok(100 - guarded.opponent.hp < 10, `lost ${100 - guarded.opponent.hp}`);
});

test('the bench press cannot grab from a distance', () => {
  const { opponent, step } = castSuper('Djox', 300);
  step(200);
  assert.strictEqual(opponent.hp, 100);
});

test('blocking the end of the wind-up stops the levitation slam', () => {
  const { opponent, step } = castSuper('Kosmajac');
  hold(opponent, blockHigh);
  step(200);
  assert.ok(100 - opponent.hp < 6, `lost ${100 - opponent.hp}`);
  assert.notStrictEqual(opponent.state, 'held');
});

test('walking out of the context window before it shuts is safe', () => {
  const { opponent, step } = castSuper('Luka');
  hold(opponent, () => ({ right: true }));
  step(200);
  assert.strictEqual(opponent.hp, 100);
});

test('the pumpkin head swaps left and right, then wears off', () => {
  const { opponent, step, stepUntil } = castSuper('Ludaja');
  stepUntil(() => opponent.reversed > 0, 150);
  step(60);
  const start = opponent.x;
  hold(opponent, () => ({ left: true }));
  step(30);
  assert.ok(opponent.x > start, 'left walks right');
  step(300);
  assert.strictEqual(opponent.reversed, 0);
});

test('the beer flood drains only feet on the floor', () => {
  const { player, opponent, step } = castSuper('Dragan');
  step(100);
  const wet = opponent.hp;
  assert.ok(wet < 100);
  opponent.y -= 300;
  opponent.vy = 0;
  step(1);
  assert.strictEqual(opponent.hp, wet);
  step(400);
  assert.strictEqual(player.flood, 0);
});

test('a blocked sliding tackle does not start the juggle', () => {
  const { opponent, step } = castSuper('Kare');
  hold(opponent, blockLow);
  step(200);
  assert.ok(100 - opponent.hp < 3, `lost ${100 - opponent.hp}`);
});

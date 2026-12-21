import test from 'node:test';
import assert from 'node:assert';
import { startFight } from './harness.js';

const ROSTER = ['Zebi', 'Slavko', 'Djox', 'Gari', 'Luka', 'Saki', 'Dragan', 'Ludaja', 'Zoki', 'Kosmajac', 'Kare'];

// starts the named fighter's signature from the given distance; returns the frame the opponent got dazed
function dazeWith(name, distance) {
  const game = startFight({ p1: ROSTER.indexOf(name), cpu: 0 });
  const { player, opponent, stepUntil } = game;
  player.x = opponent.x - distance;
  player.startSig();
  stepUntil(() => opponent.state === 'dazed', 200);
  return game;
}

// game frames (hit-stop freezes not counted) until the dazed opponent can move again
function dazeLength({ opponent, step }) {
  let frames = 0;
  for (let i = 0; i < 400 && opponent.state === 'dazed'; i++) {
    const before = opponent.t;
    step();
    if (opponent.t !== before) frames++;
  }
  return frames;
}

test("Zoki's headbutt stuns for 2.5 seconds", () => {
  const frames = dazeLength(dazeWith('Zoki', 400));
  assert.ok(Math.abs(frames - 150) <= 2, `dazed for ${frames} frames`);
});

test("Kosmajac's psychic blast stuns for 3 seconds", () => {
  const frames = dazeLength(dazeWith('Kosmajac', 450));
  assert.ok(Math.abs(frames - 180) <= 2, `dazed for ${frames} frames`);
});

test('a dazed fighter stays dazed when punched', () => {
  const game = dazeWith('Zoki', 400);
  const { opponent, player, tap, step, stepUntil } = game;
  stepUntil(() => player.state === 'idle', 60);
  player.x = opponent.x - 90;
  const hp = opponent.hp;
  tap('KeyJ');
  step(12);
  assert.ok(opponent.hp < hp, 'the punch landed');
  assert.strictEqual(opponent.state, 'dazed');
});

test('Ludaja and Kare hit from range', () => {
  for (const name of ['Ludaja', 'Kare']) {
    const { player, opponent, stepUntil } = startFight({ p1: ROSTER.indexOf(name), cpu: 0 });
    player.x = opponent.x - 450;
    player.startSig();
    stepUntil(() => opponent.hp < 100, 150);
  }
});

// damage the opponent takes from one signature, armour off
function signatureDamage(name, distance = 400) {
  const p1 = ROSTER.indexOf(name);
  const { player, opponent, step } = startFight({ p1, cpu: p1 === 0 ? 1 : 0 });
  player.x = opponent.x - distance;
  opponent.armor = 0;
  player.startSig();
  step(400);
  return 100 - opponent.hp;
}

test('every signature that hits does the same damage', () => {
  for (const name of ['Zebi', 'Slavko', 'Djox', 'Gari', 'Luka', 'Saki', 'Ludaja', 'Kare']) {
    const damage = signatureDamage(name, name === 'Djox' ? 100 : 400);   // the spin only hits up close
    assert.ok(Math.abs(damage - 14) < 0.2, `${name} did ${damage.toFixed(1)} damage`);
  }
});

test('Zoki and Kosmajac only stun', () => {
  for (const name of ['Zoki', 'Kosmajac']) assert.strictEqual(signatureDamage(name), 0, name);
});

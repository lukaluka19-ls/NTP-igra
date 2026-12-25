import test from 'node:test';
import assert from 'node:assert';
import { startFight, loadGame } from '../harness.js';

const SIGNATURE = 10, SUPER = 20;
const ROSTER = [...loadGame().sandbox.__chars].map(c => c.name);
// these power up their user and hit nobody
const NO_HIT = { signature: ['Dragan', 'Mare', 'Mirta'], super: ['Neven', 'Mirta', 'Kofi'] };
const CLOSE_RANGE = ['Djox'];

// damage to an opponent who stands still and takes all of it
function damageOf(name, isSuper, prepare = () => {}) {
  const p1 = ROSTER.indexOf(name);
  const game = startFight({ p1, cpu: p1 === 0 ? 1 : 0 });
  const { player, opponent, step } = game;
  opponent.controller.read = () => ({});
  player.x = opponent.x - (CLOSE_RANGE.includes(name) ? 100 : 400);
  prepare(game);
  player.startSig(isSuper);
  step(500);
  return 100 - opponent.hp;
}

function assertDamage(name, isSuper, prepare) {
  const damage = damageOf(name, isSuper, prepare);
  assert.ok(Math.abs(damage - (isSuper ? SUPER : SIGNATURE)) < 0.1, `${name} did ${damage.toFixed(2)}`);
}

test('every signature that hits does the same damage', () => {
  for (const name of ROSTER.filter(n => !NO_HIT.signature.includes(n))) assertDamage(name, false);
});

test('every super that hits does the same damage, more than a signature', () => {
  for (const name of ROSTER.filter(n => !NO_HIT.super.includes(n))) assertDamage(name, true);
});

test('power-ups do no damage themselves', () => {
  for (const name of NO_HIT.signature) assert.strictEqual(damageOf(name, false), 0, name);
  for (const name of NO_HIT.super) assert.strictEqual(damageOf(name, true), 0, name);
});

test('a boost or a combo does not change ability damage', () => {
  assertDamage('Kofi', false, ({ player }) => Object.assign(player, { boost: 'prava', buff: 480 }));
  assertDamage('Neven', false, ({ player }) => Object.assign(player, { boost: 'rage', buff: 360 }));
  const { player, opponent, stepUntil } = startFight({ p1: ROSTER.indexOf('Vladimir'), cpu: 0 });
  player.x = opponent.x - 400;
  player.startSig(true);
  stepUntil(() => { opponent.combo = 3; return opponent.hp < 100; }, 150);
  assert.ok(Math.abs(100 - opponent.hp - SUPER) < 0.1, `did ${100 - opponent.hp}`);
});

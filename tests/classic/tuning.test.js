import test from 'node:test';
import assert from 'node:assert';
import { startFight } from '../harness.js';

test('a punch winds up, strikes and follows through', () => {
  const { player, step, stepUntil } = startFight();
  player.startAttack('cross');
  const reach = () => player.sk.rHand[0];
  step(player.attack.startup);
  const woundUp = reach();
  step(1);
  assert.strictEqual(player.attackPhase(), 'active');
  const struck = reach();
  stepUntil(() => player.attackPhase() === 'recover');
  step(2);
  assert.ok(woundUp < struck - 40, 'the fist starts well behind the strike');
  assert.ok(reach() > woundUp + 40, 'the fist does not snap straight back');
});

test('F2 shows and hides the tuning view', () => {
  const { G, player, tap } = startFight();
  player.startAttack('roundhouse');
  tap('F2');
  assert.strictEqual(G.showBoxes, true);
  tap('F2');
  assert.strictEqual(G.showBoxes, false);
});

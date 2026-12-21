import test from 'node:test';
import assert from 'node:assert';
import { startFight } from './harness.js';

test('there are five arenas and a new match moves to another one', () => {
  const { G, step } = startFight();
  const seen = new Set([G.arena]);
  for (let i = 0; i < 40; i++) {
    const before = G.arena;
    step();
    Object.assign(G, { phase: 'over', phaseT: 40 });
    G.fighters[0].controller.wantsRematch = () => true;
    step();
    assert.notStrictEqual(G.arena, before);
    seen.add(G.arena);
  }
  assert.strictEqual(seen.size, 5);
});

import test from 'node:test';
import assert from 'node:assert';
import { startFight, loadGame } from '../harness.js';

test('there are eight arenas and a new match moves to another one', () => {
  const { G, step } = startFight();
  const seen = new Set([G.arena]);
  for (let i = 0; i < 150; i++) {
    const before = G.arena;
    step();
    Object.assign(G, { phase: 'over', phaseT: 40 });
    G.fighters[0].controller.wantsRematch = () => true;
    step();
    assert.notStrictEqual(G.arena, before);
    seen.add(G.arena);
  }
  assert.strictEqual(seen.size, 8);
});

// up to the arena picker: a fighter, then nothing to wear
function openPicker(game) {
  game.sandbox.__go('select');
  for (const code of ['Enter', 'Enter']) { game.sandbox.__step(1, [code]); game.sandbox.__step(1); }
  assert.strictEqual(game.sandbox.__sel.phase, 'arena');
}

test('the picked arena is fought in, also in a rematch', () => {
  const game = loadGame();
  const { __sel: SEL, __game: G, __app: app, __step: step } = game.sandbox;
  openPicker(game);
  step(1, ['KeyD']);
  step(1, ['Enter']);
  assert.ok(SEL.arena, 'an arena is picked');
  const picked = SEL.arena;
  step(700);
  assert.strictEqual(app.scene, 'fight');
  assert.strictEqual(G.arena, picked);
  Object.assign(G, { phase: 'over', phaseT: 40 });
  G.fighters[0].controller.wantsRematch = () => true;
  step(1);
  assert.strictEqual(G.arena, picked);
});

test('escape goes from the picker back to the wardrobe, and RANDOM picks no arena', () => {
  const game = loadGame();
  const { __sel: SEL, __step: step } = game.sandbox;
  openPicker(game);
  step(1, ['Escape']);
  assert.strictEqual(SEL.phase, 'dress');
  step(1, ['Enter']);
  step(1, ['Enter']);
  assert.strictEqual(SEL.arena, null);
  assert.strictEqual(SEL.phase, 'cpu');
});

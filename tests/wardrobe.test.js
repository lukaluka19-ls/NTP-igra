// Run with: npm test
import test from 'node:test';
import assert from 'node:assert';
import { loadGame, startFight } from './harness.js';

function openWardrobe() {
  const game = loadGame();
  const { sandbox, emit } = game;
  const tap = code => {
    emit('keydown', { code, key: code.replace('Key', '').toLowerCase(), repeat: false });
    sandbox.__step(1);
    emit('keyup', { code });
  };
  sandbox.__go('select');
  tap('Enter');
  return { ...game, tap, SEL: sandbox.__sel };
}

test('after picking a fighter the player dresses him, and he fights in those clothes', () => {
  const { sandbox, tap, SEL } = openWardrobe();
  assert.strictEqual(SEL.phase, 'dress');
  tap('KeyD');                 // head: a cap
  tap('KeyS');
  tap('KeyS');
  tap('KeyD');
  tap('KeyD');                 // top: a tank top
  tap('KeyK');                 // in the next colour
  tap('Enter');
  assert.strictEqual(SEL.phase, 'arena');
  tap('Enter');
  assert.strictEqual(SEL.phase, 'cpu');
  sandbox.__step(200);
  assert.strictEqual(sandbox.__game.scene, 'vs');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(SEL.outfits[0])), {
    head: { item: 'cap', color: 2 }, face: { item: 'none', color: 0 }, top: { item: 'tank', color: 2 }, hands: { item: 'none', color: 0 }, bottom: { item: 'none', color: 0 }, feet: { item: 'none', color: 0 }, stance: { item: 'karate', color: 0 },
  });
  sandbox.__go('fight');
  assert.strictEqual(sandbox.__game.fighters[0].outfit.top.item, 'tank');
});

test('a fighter comes to the wardrobe with nothing on, even after a dressed visit, and ESC goes back to the fighters', () => {
  const { sandbox, tap, SEL } = openWardrobe();
  tap('KeyD');
  tap('Enter');
  sandbox.__go('select');
  assert.strictEqual(SEL.outfits[0].head.item, 'none');
  tap('Enter');
  assert.strictEqual(SEL.phase, 'dress');
  assert.ok(Object.values(SEL.outfits[0]).every(piece => piece.item === 'none' || piece.item === 'karate'));
  tap('Escape');
  assert.strictEqual(SEL.phase, 'p1');
  assert.strictEqual(sandbox.__game.scene, 'select');
});

test('every stance can be picked, is drawn its own way, and changes nothing in the fight', () => {
  const { tap, SEL } = openWardrobe();
  const stances = [];
  tap('KeyW');                 // the last row
  do {
    stances.push(SEL.outfits[0].stance.item);
    tap('KeyD');
  } while (SEL.outfits[0].stance.item !== stances[0] && stances.length < 50);
  assert.ok(stances.includes('boxing') && stances.length >= 5, stances.join());

  const looks = new Set(), bodies = new Set();
  for (const item of stances) {
    const { player, step } = startFight({ seed: 3 });
    player.outfit = { ...player.outfit, stance: { item, color: 0 } };
    step(40);
    looks.add(JSON.stringify(player.motion.pose));
    bodies.add(JSON.stringify(player.hurtShapes()));
  }
  assert.strictEqual(looks.size, stances.length, 'two stances look the same');
  assert.strictEqual(bodies.size, 1, 'a stance moved the hit boxes');
});

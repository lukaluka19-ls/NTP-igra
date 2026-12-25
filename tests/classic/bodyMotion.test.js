import test from 'node:test';
import assert from 'node:assert';
import { startFight } from '../harness.js';

const ATTACKS = ['jab', 'cross', 'hook', 'bodykick', 'roundhouse', 'uppercut', 'sweep'];

// the same exchange of blows; spoil(fighter) runs before every frame
function brawl(spoil) {
  const { G, player, opponent, step } = startFight({ seed: 5 });
  const record = [];
  player.x = opponent.x - 105;
  for (let i = 0; i < 700; i++) {
    if (i % 50 === 0 && player.is('free')) player.startAttack(ATTACKS[(i / 50) % ATTACKS.length]);
    if (i % 175 === 25 && opponent.is('free')) opponent.startAttack('cross');
    G.fighters.forEach(spoil);
    step();
    record.push(JSON.stringify(G.fighters.map(f => [f.state, f.x, f.y, f.hp, f.hurtShapes()])));
  }
  return record;
}

test('how the body is drawn never changes the fight', () => {
  const plain = brawl(() => {});
  const spoiled = brawl(f => {
    Object.assign(f.motion, { hip: 40, twist: -30 });
    for (const joint of Object.values(f.look)) if (Array.isArray(joint)) joint[0] += 500;
  });
  assert.ok(plain.some(frame => frame.includes('"hit"')), 'nobody was hit');
  assert.deepStrictEqual(spoiled, plain);
});

test('a foot on the floor does not slide while walking', () => {
  const { player, opponent, step } = startFight();
  player.x = opponent.x - 450;
  player.controller = { isHuman: false, read: () => ({ right: true }) };
  step(20);
  let planted = 0;
  for (let i = 0; i < 35; i++) {
    const before = ['fAnk', 'rAnk'].map(name => player.toWorld(player.look[name]));
    step();
    assert.strictEqual(player.state, 'walk');
    ['fAnk', 'rAnk'].forEach((name, k) => {
      const now = player.toWorld(player.look[name]);
      if (before[k][1] < player.y - 0.5 || now[1] < player.y - 0.5) return;
      planted++;
      assert.ok(Math.abs(now[0] - before[k][0]) < 1.5, `${name} slid ${(now[0] - before[k][0]).toFixed(1)} px`);
    });
  }
  assert.ok(planted > 10, 'no foot was ever planted');
});

test('every joint stays finite through every state a brawl reaches', () => {
  brawl(f => {
    for (const [name, joint] of Object.entries(f.look)) assert.ok([joint].flat().every(Number.isFinite), `${name} in ${f.state}`);
  });
});

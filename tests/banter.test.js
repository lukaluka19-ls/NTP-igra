import test from 'node:test';
import assert from 'node:assert';
import { RIVALRIES, TAUNTS } from '../src/shared/config/rivalries.js';
import { banterOf } from '../src/shared/state/banter.js';
import { loadGame } from './harness.js';

const LONGEST = 75;
const game = loadGame();
const keys = game.sandbox.__chars.map(c => c.key);
const first = list => list[0];

test('every pair of fighters has something to say, in lines that fit a bubble', () => {
  for (const left of keys) for (const right of keys) {
    const lines = banterOf([left, right], first);
    assert.deepStrictEqual(lines.map(line => line.side).sort(), [0, 1], left + ' v ' + right);
  }
  const all = [...Object.values(RIVALRIES).flat(2), ...Object.values(TAUNTS).flatMap(t => [...t.opens, ...t.answers])];
  for (const line of all) assert.ok(line && line.length <= LONGEST, line);
});

test('a rivalry names real fighters, once per pair, and the first one named speaks first on either side', () => {
  const pairs = Object.keys(RIVALRIES).map(pair => pair.split(' vs '));
  for (const pair of pairs) assert.ok(pair.length === 2 && pair.every(key => keys.includes(key)), pair.join());
  assert.strictEqual(new Set(pairs.map(pair => pair.slice().sort().join())).size, pairs.length, 'a pair is listed twice');
  assert.strictEqual(banterOf(['vladimir', 'zebi'], first)[0].side, 0);
  assert.strictEqual(banterOf(['zebi', 'vladimir'], first)[0].side, 1);
});

test('the VS screen says both lines, then starts the fight, and can be skipped', () => {
  const { sandbox, spoken } = game;
  Object.assign(sandbox.__sel, { p1: keys.indexOf('gari'), cpu: keys.indexOf('zoki') });
  sandbox.__go('vs');
  spoken.length = 0;
  sandbox.__step(330);
  assert.strictEqual(sandbox.__app.scene, 'fight');
  assert.deepStrictEqual(spoken.slice(0, 2).map(line => line.text), RIVALRIES['gari vs zoki'][0]);
  sandbox.__go('vs');
  sandbox.__step(50);
  sandbox.__step(2, ['Enter']);
  assert.strictEqual(sandbox.__app.scene, 'fight');
});

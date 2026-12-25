import test from 'node:test';
import assert from 'node:assert';
import { startFight } from '../harness.js';

// two people, neither touching anything unless the test says so; this computer is seat 0
function onlineMatch(options) {
  const inbox = [{ rematch: false }, { rematch: false }];
  const controllers = inbox.map((mail, seat) => ({
    isHuman: true, isLocal: seat === 0, read: () => ({}), typed: () => '', wantsRematch: () => mail.rematch,
  }));
  const match = { controllers, advance: () => true, check: () => {}, leave: () => {} };
  return { ...startFight({ online: match, ...options }), inbox, controllers };
}

// the clock runs out on a player one round from losing
function loseMatch(game, loserSeat) {
  const wins = loserSeat === 0 ? [0, 1] : [1, 0];
  Object.assign(game.G, { wins, time: 1 });
  game.G.fighters[loserSeat].hp = 10;
  game.stepUntil(() => game.G.phase === 'over', 400);
}

test('an online match is fought by the two people it was set up with', () => {
  const { G, controllers } = onlineMatch();
  assert.deepStrictEqual([...G.fighters].map(f => f.controller), controllers);
});

test('only wins of the player at this computer are counted', () => {
  const lost = onlineMatch();
  loseMatch(lost, 0);
  assert.strictEqual(lost.stored.ntp_wins, undefined);
  const won = onlineMatch();
  loseMatch(won, 1);
  assert.strictEqual(won.stored.ntp_wins, '4');
});

test('an opponent brings their own fighter, even to a player with no wins', () => {
  const { G, sandbox } = onlineMatch({ cpu: 6, wins: 0 });
  assert.strictEqual(sandbox.__app.scene, 'fight');
  assert.strictEqual(G.fighters[1].char.name, 'Dragan');
});

test('an online rematch starts only after both ask for it, in any order', () => {
  const game = onlineMatch();
  const { G, inbox, step } = game;
  loseMatch(game, 1);
  step(40);
  inbox[1].rematch = true;
  step();
  inbox[1].rematch = false;
  step(20);
  assert.strictEqual(G.phase, 'over');
  inbox[0].rematch = true;
  step();
  assert.strictEqual(G.phase, 'intro');
});

test('help does not pause an online match', () => {
  const { G, tap, step } = onlineMatch();
  tap('KeyP');
  const before = G.time;
  step(30);
  assert.strictEqual(G.time, before - 30);
});

// The 3D party in the real bundle: two copies of the page, joined through the local room server.
import test, { before, after } from 'node:test';
import assert from 'node:assert';
import { loadGame } from './harness.js';
import { startRoomServer } from './roomServer.js';

let server;
before(async () => { server = await startRoomServer(); });
after(() => server.stop());

const pause = () => new Promise(resolve => setTimeout(resolve, 1));

function open(room, options = {}) {
  const address = { protocol: 'http:', host: `${server.address}:${server.port}`, search: room ? '?room=' + room : '', pathname: '/' };
  const game = loadGame({ address, ...options });
  return { ...game, app: game.sandbox.__app, state3d: game.sandbox.__state3d, step: () => game.sandbox.__step(1) };
}

async function runUntil(games, condition, limit = 2000) {
  for (let i = 0; i < limit && !condition(); i++) {
    games.forEach(game => game.step());
    await pause();
  }
  assert.ok(condition(), 'condition was never reached');
}

// '' while nothing has been written there: the fake element answers with an object
const read = (game, id) => { const { textContent } = game.byId(id); return typeof textContent === 'string' ? textContent : ''; };
const status = game => read(game, 'party3dStatus');

async function gather(room) {
  const host = open(room);
  await runUntil([host], () => host.app.scene === 'party3d');
  const guest = open(room);
  const games = [host, guest];
  await runUntil(games, () => guest.app.scene === 'party3d' && status(host).includes('Player 2 to be ready'));
  return { games, host, guest };
}

test('a party of two starts the same 3D match on both pages, and another when both ask for it', async () => {
  const { games, host, guest } = await gather('3dtogether');
  host.fire('party3dStart', 'click');
  assert.strictEqual(host.app.scene, 'party3d', 'nothing starts before the guest is ready');
  guest.fire('party3dReady', 'click');
  await runUntil(games, () => status(host).includes('Everyone is ready'));
  host.fire('party3dStart', 'click');
  await runUntil(games, () => games.every(({ app }) => app.scene === 'fight3d'));
  const starts = games.map(({ state3d }) => JSON.stringify({ ...state3d.online.start, seat: 0 }));
  assert.strictEqual(starts[0], starts[1]);
  assert.deepStrictEqual(games.map(({ state3d }) => state3d.online.own), [0, 1]);

  host.fire('end3dRematch', 'click');
  await runUntil(games, () => guest.state3d.online.listUndecided().length === 1);
  assert.strictEqual(guest.state3d.online.start.round, 1, 'one asking is not enough');
  guest.fire('end3dRematch', 'click');
  await runUntil(games, () => games.every(({ state3d }) => state3d.online.start.round === 2));
  assert.strictEqual(guest.state3d.online.start.hasEntrance, false);
});

test('when one leaves a match of two, the other is back in the party and told so', async () => {
  const { games, host, guest } = await gather('3dleaving');
  guest.fire('party3dReady', 'click');
  await runUntil(games, () => status(host).includes('Everyone is ready'));
  host.fire('party3dStart', 'click');
  await runUntil(games, () => games.every(({ app }) => app.scene === 'fight3d'));
  // the host goes, so the guest is the next to hold the party
  host.fire('pause3dQuit', 'click');
  assert.strictEqual(host.app.scene, 'title');
  await runUntil([guest], () => guest.app.scene === 'party3d');
  assert.match(status(guest), /Player 1 left/);
  const newcomer = open('3dleaving');
  await runUntil([guest, newcomer], () => newcomer.app.scene === 'party3d' && status(guest).includes('Player 1 to be ready'), 500);
});

// `count` pages in one party, all in the same match
async function startTogether(room, count) {
  const games = [];
  for (let i = 0; i < count; i++) {
    games.push(open(room));
    await runUntil(games, () => games[i].app.scene === 'party3d' && (i === 0 || status(games[0]).includes(`Player ${i + 1}`)));
  }
  games.slice(1).forEach(game => game.fire('party3dReady', 'click'));
  await runUntil(games, () => status(games[0]).includes('Everyone is ready'));
  games[0].fire('party3dStart', 'click');
  await runUntil(games, () => games.every(({ app }) => app.scene === 'fight3d'));
  return games;
}

async function joinLate(room, games) {
  const newcomer = open(room);
  await runUntil([...games, newcomer], () => newcomer.app.scene === 'party3d' && status(newcomer).includes('A match is on'));
  return newcomer;
}

test('one who takes the seat of somebody who left is not pulled into the rematch', async () => {
  const [host, leaver, third] = await startTogether('3drematch', 3);
  leaver.fire('pause3dQuit', 'click');
  await runUntil([host, third], () => host.state3d.online.listPresent().length === 2);
  const newcomer = await joinLate('3drematch', [host, third]);
  [host, third].forEach(game => game.fire('end3dRematch', 'click'));
  await runUntil([host, third, newcomer], () => [host, third].every(({ state3d }) => state3d.online.start.round === 2));
  for (let i = 0; i < 20; i++) { newcomer.step(); await pause(); }
  assert.strictEqual(newcomer.app.scene, 'party3d');
  assert.ok(!host.state3d.online.start.drivers.includes(1));
});

test('once all who play have left, whoever waited can start a match', async () => {
  const players = await startTogether('3dheirs', 3);
  const heir = await joinLate('3dheirs', players);
  players.forEach(player => player.fire('pause3dQuit', 'click'));
  await runUntil([heir], () => !status(heir).includes('A match is on'));
  const friend = open('3dheirs');
  await runUntil([heir, friend], () => friend.app.scene === 'party3d' && status(heir).includes('to be ready'));
  friend.fire('party3dReady', 'click');
  await runUntil([heir, friend], () => status(heir).includes('Everyone is ready'));
  heir.fire('party3dStart', 'click');
  await runUntil([heir, friend], () => [heir, friend].every(({ app }) => app.scene === 'fight3d'));
});

test('a 3D party is not joined where the 3D game cannot run, and says why', () => {
  const game = open('3dnowhere', { webgl2: false });
  assert.strictEqual(game.app.scene, 'title');
  assert.match(game.byId('onlineStatus').textContent, /3D game/);
});

test('a typed code nobody has leads back to the menu, for a 3D party too', async () => {
  const game = open('');
  game.byId('onlineJoinCode').value = '3D nobody';
  game.fire('onlineJoin', 'submit');
  await runUntil([game], () => read(game, 'onlineError').includes('No party'));
  assert.strictEqual(game.app.scene, 'title');
});

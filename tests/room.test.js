// Runs server/worker.js in the local Cloudflare runtime and talks to it like two browsers would.
import test, { before, after } from 'node:test';
import assert from 'node:assert';
import http from 'node:http';
import { startRoomServer } from './roomServer.js';

const SILENCE = 700;    // milliseconds
let server;

before(async () => { server = await startRoomServer({ silence: SILENCE }); });
after(() => server.stop());

function join(room) {
  const socket = new WebSocket(`ws://${server.address}:${server.port}/room/${room}`);
  const inbox = [], waiting = [];
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    const deliver = waiting.shift();
    if (deliver) deliver(message);
    else inbox.push(message);
  });
  const next = () => inbox.length ? Promise.resolve(inbox.shift()) : new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('no message arrived in room ' + room)), 3000);
    waiting.push(message => { clearTimeout(timeout); resolve(message); });
  });
  return { socket, inbox, next, send: message => socket.send(JSON.stringify(message)) };
}

// fetch() refuses to send an Upgrade header, so this asks the way a browser on another site would
function upgradeStatus(room, origin) {
  return new Promise((resolve, reject) => {
    const request = http.get({
      host: server.address, port: server.port, path: '/room/' + room,
      headers: { Connection: 'Upgrade', Upgrade: 'websocket', Origin: origin, 'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==', 'Sec-WebSocket-Version': '13' },
    });
    request.on('response', response => resolve(response.statusCode));
    request.on('upgrade', (response, socket) => { socket.destroy(); resolve(response.statusCode); });
    request.on('error', reject);
  });
}

async function pair(room) {
  const first = join(room);
  const welcomes = [await first.next()];
  const second = join(room);
  welcomes.push(await second.next());
  const ready = [await first.next(), await second.next()];
  return { first, second, welcomes, ready };
}

test('two players get a seat each and are told when both are there', async () => {
  const { first, second, welcomes, ready } = await pair('seats');
  assert.deepStrictEqual(welcomes.map(m => [m.type, m.seat]), [['welcome', 0], ['welcome', 1]]);
  assert.deepStrictEqual(ready.map(m => m.type), ['ready', 'ready']);
  first.socket.close();
  second.socket.close();
});

test('a message reaches the other player and nobody else', async () => {
  const { first, second } = await pair('relay');
  const other = await pair('elsewhere');
  first.send({ type: 'input', tick: 1 });
  assert.deepStrictEqual(await second.next(), { type: 'input', tick: 1, seat: 0 });
  second.send({ type: 'input', tick: 2 });
  assert.deepStrictEqual(await first.next(), { type: 'input', tick: 2, seat: 1 });
  assert.deepStrictEqual([other.first.inbox, other.second.inbox], [[], []]);
  [first, second, other.first, other.second].forEach(player => player.socket.close());
});

test('a third player is told the room is full', async () => {
  const { first, second } = await pair('full');
  const third = join('full');
  assert.strictEqual((await third.next()).type, 'full');
  first.socket.close();
  second.socket.close();
});

test('a player is told when the other one leaves, and the seat opens up', async () => {
  const { first, second } = await pair('leaving');
  first.socket.close();
  assert.strictEqual((await second.next()).type, 'left');
  const newcomer = join('leaving');
  const { seat, seats } = await newcomer.next();
  assert.deepStrictEqual([seat, seats], [0, [1, 0]], 'whoever has been there longest comes first');
  newcomer.socket.close();
  second.socket.close();
});

test('only a socket request for a well-formed room name reaches a room', async () => {
  const address = `http://${server.address}:${server.port}`;
  assert.strictEqual((await fetch(address + '/room/seats')).status, 426);
  assert.strictEqual((await fetch(address + '/room/' + 'x'.repeat(40))).status, 404);
  assert.strictEqual(await upgradeStatus('seats', 'https://example.com'), 403);
  assert.strictEqual(await upgradeStatus('seats', address), 101);
});

test('a room whose name starts with 3d seats six, who are told of each other by seat', async () => {
  const players = [];
  for (let seat = 0; seat < 6; seat++) {
    const player = join('3dparty');
    const { type, seat: given, seats } = await player.next();
    assert.deepStrictEqual([type, given, seats], ['welcome', seat, Array.from({ length: seat + 1 }, (_, i) => i)]);
    for (const other of players) assert.deepStrictEqual(await other.next(), { type: 'joined', seat });
    players.push(player);
  }
  const seventh = join('3dparty');
  assert.strictEqual((await seventh.next()).type, 'full');
  players[2].send({ type: 'input', tick: 1 });
  players[2].socket.close();
  // everybody else hears the last of them, and then that they are gone
  for (const other of players.filter((_, i) => i !== 2)) {
    assert.deepStrictEqual([await other.next(), await other.next()], [{ type: 'input', tick: 1, seat: 2 }, { type: 'left', seat: 2 }]);
  }
  players.forEach(player => player.socket.close());
});

test('one not heard from is dropped once somebody asks, and one just heard from is not', async () => {
  const { first, second } = await pair('silence');
  second.send({ type: 'hello' });
  await first.next();
  first.send({ type: 'silent' });
  await new Promise(resolve => setTimeout(resolve, 100));
  assert.deepStrictEqual(first.inbox, []);
  await new Promise(resolve => setTimeout(resolve, SILENCE + 200));
  first.send({ type: 'silent' });
  assert.deepStrictEqual(await first.next(), { type: 'left', seat: 1 });
  first.socket.close();
});

async function gather(room, count) {
  const players = [];
  for (let seat = 0; seat < count; seat++) {
    const player = join(room);
    await player.next();
    for (const other of players) await other.next();
    players.push(player);
  }
  return players;
}

test('only those somebody waits for are dropped, however quiet the rest of the party is', async () => {
  const [asker, missing, watcher] = await gather('3dquiet', 3);
  const ask = () => asker.send({ type: 'silent', seats: [1] });
  ask();
  await new Promise(resolve => setTimeout(resolve, SILENCE + 200));
  ask();
  assert.deepStrictEqual([await asker.next(), await watcher.next()], [{ type: 'left', seat: 1 }, { type: 'left', seat: 1 }]);
  await new Promise(resolve => setTimeout(resolve, 100));
  assert.deepStrictEqual([asker.inbox, watcher.inbox], [[], []]);
  [asker, missing, watcher].forEach(({ socket }) => socket.close());
});

test('in a party nobody speaks for another, or for the server', async () => {
  const [first, second] = await gather('3dforged', 2);
  for (const type of ['left', 'full', 'welcome', 'joined']) first.send({ type, seat: 1 });
  first.socket.send('no message at all');
  first.socket.send('null');
  first.send({ type: 'ask', seat: 1, isReady: true });
  assert.deepStrictEqual(await second.next(), { type: 'ask', seat: 0, isReady: true });
  assert.deepStrictEqual(second.inbox, []);
  [first, second].forEach(({ socket }) => socket.close());
});

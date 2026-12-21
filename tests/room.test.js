// Runs server/worker.js in the local Cloudflare runtime and talks to it like two browsers would.
import test, { before, after } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { unstable_dev } from 'wrangler';

const ROOT = path.join(import.meta.dirname, '..');
let server;

before(async () => {
  fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });      // wrangler needs the folder, not the game
  server = await unstable_dev(path.join(ROOT, 'server/worker.js'), {
    config: path.join(ROOT, 'wrangler.jsonc'),
    logLevel: 'error',
    experimental: { disableExperimentalWarning: true },
  });
});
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
  assert.deepStrictEqual(await second.next(), { type: 'input', tick: 1 });
  second.send({ type: 'input', tick: 2 });
  assert.deepStrictEqual(await first.next(), { type: 'input', tick: 2 });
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
  assert.deepStrictEqual([(await newcomer.next()).seat], [0]);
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

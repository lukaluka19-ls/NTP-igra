import test from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import { loadAssets, STALL_MS } from '../../src/tenkaichi/view/rendering/assets.js';
import { startLoad } from '../../src/tenkaichi/scenes/loadAttempt.js';

const FILES = { sky: 'arena/sky.hdr', ground: 'arena/ground.jpg' };
const settle = () => new Promise(resolve => setImmediate(resolve));

// stands in for the network: each file arrives, fails or reports bytes when the test says so
function createFetcher() {
  const requests = new Map();
  return {
    load: (file, onBytes) => new Promise((resolve, reject) => requests.set(file, { resolve, reject, onBytes })),
    abort() {},
    request: file => requests.get(file),
  };
}

function createTexture() {
  const texture = new THREE.Texture();
  texture.addEventListener('dispose', () => { texture.isFreed = true; });
  return texture;
}

test('assets are handed over by name once every file is in, counting as they arrive', async () => {
  const fetcher = createFetcher(), progress = [];
  const { ready } = loadAssets(FILES, (arrived, total) => progress.push([arrived, total]), fetcher);
  const sky = createTexture(), ground = createTexture();
  fetcher.request(FILES.ground).resolve(ground);
  fetcher.request(FILES.sky).resolve(sky);
  assert.deepStrictEqual(await ready, { sky, ground });
  assert.deepStrictEqual(progress, [[1, 2], [2, 2]]);
});

test('disposing frees what has arrived and what arrives afterwards', async () => {
  const fetcher = createFetcher();
  const { dispose } = loadAssets(FILES, () => {}, fetcher);
  const early = createTexture(), late = createTexture();
  fetcher.request(FILES.sky).resolve(early);
  await settle();
  dispose();
  fetcher.request(FILES.ground).resolve(late);
  await settle();
  assert.deepStrictEqual([early.isFreed, late.isFreed], [true, true]);
});

test('loading gives up only after 20 seconds in which nothing arrives', async context => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const fetcher = createFetcher();
  const { ready } = loadAssets(FILES, () => {}, fetcher);
  let failure = null;
  ready.catch(error => { failure = error; });
  context.mock.timers.tick(STALL_MS - 1);
  fetcher.request(FILES.sky).onBytes();
  context.mock.timers.tick(STALL_MS - 1);
  await settle();
  assert.strictEqual(failure, null);
  context.mock.timers.tick(1);
  await settle();
  assert.match(failure.message, /nothing arrived/);
});

function createAttempt() {
  const attempt = { disposed: false };
  attempt.ready = new Promise((resolve, reject) => Object.assign(attempt, { resolve, reject }));
  attempt.dispose = () => { attempt.disposed = true; };
  return attempt;
}

function watchLoad(load) {
  const heard = [];
  const loading = startLoad(load, { ready: assets => heard.push(['ready', assets]), failed: error => heard.push(['failed', error.message]) });
  return { loading, heard };
}

test('a load that finishes after it was left is thrown away', async () => {
  const attempt = createAttempt();
  const { loading, heard } = watchLoad(() => attempt);
  loading.leave();
  attempt.resolve('assets');
  await settle();
  assert.deepStrictEqual(heard, []);
  assert.strictEqual(attempt.disposed, true);
});

test('a failed load is disposed and reported', async () => {
  const attempt = createAttempt();
  const { heard } = watchLoad(() => attempt);
  attempt.reject(new Error('no sky'));
  await settle();
  assert.deepStrictEqual(heard, [['failed', 'no sky']]);
  assert.strictEqual(attempt.disposed, true);
});

test('a load that cannot even start is reported', async () => {
  const { heard } = watchLoad(() => { throw new Error('no graphics'); });
  await settle();
  assert.deepStrictEqual(heard, [['failed', 'no graphics']]);
});

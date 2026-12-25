// Run with: npm test
import test from 'node:test';
import assert from 'node:assert';
import { loadGame } from '../harness.js';

function loadPhone() {
  const requests = [];
  const orientation = { type: 'portrait-primary', addEventListener: (type, listener) => { orientation.turn = listener; } };
  const documentElement = { requestFullscreen: async () => { requests.push(orientation.type); } };
  loadGame({
    address: { protocol: 'file:', host: '', search: '?touch', pathname: '/index.html' },
    globals: { screen: { orientation }, document: { documentElement } },
  });
  const rotate = type => { orientation.type = type; orientation.turn(); };
  return { requests, rotate };
}

test('turning a phone to landscape asks for fullscreen', () => {
  const { requests, rotate } = loadPhone();
  rotate('landscape-primary');
  assert.deepStrictEqual(requests, ['landscape-primary']);
});

test('turning a phone to portrait does not ask for fullscreen', () => {
  const { requests, rotate } = loadPhone();
  rotate('portrait-primary');
  assert.deepStrictEqual(requests, []);
});

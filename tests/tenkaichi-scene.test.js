import test from 'node:test';
import assert from 'node:assert';
import { loadGame } from './harness.js';

const webAddress = search => ({ protocol: 'https:', host: 'ntp.example', search, pathname: '/' });

// the harness has no real WebGL, so the renderer is refused and the scene ends in its error state
const quiet = { console: { ...console, error: () => {} } };
// a named fighter goes straight into the fight; a plain ?3d opens the select screen first
const open3d = ({ search = '?3d=djox', globals = {}, webgl2 } = {}) => loadGame({ address: webAddress(search), globals: { ...quiet, ...globals }, webgl2 });

const settle = () => new Promise(resolve => setImmediate(resolve));
const onPanel = { closest: selector => (selector.includes('#load3d') ? {} : null) };

function pressEscape({ sandbox, emit }, target) {
  emit('keydown', { code: 'Escape', key: 'Escape', target });
  sandbox.__step(1);
}

test('a ?3d address naming a fighter opens the 3D fight in place of the 2D canvas', () => {
  const { sandbox, byId } = open3d();
  assert.strictEqual(sandbox.__game.scene, 'fight3d');
  assert.strictEqual(byId('game').hidden, true);
});

test('a browser without WebGL2 gets the 2D game from a ?3d address', () => {
  const { sandbox } = open3d({ webgl2: false });
  assert.strictEqual(sandbox.__game.scene, 'title');
});

test('a ?3d address joins no online room', () => {
  const joined = [];
  const WebSocket = class { constructor(url) { joined.push(url); } addEventListener() {} };
  open3d({ search: '?3d&room=abcd', globals: { WebSocket } });
  assert.deepStrictEqual(joined, []);
});

test('Escape leaves the 3D fight for the title and brings the 2D canvas back', () => {
  const game = open3d();
  pressEscape(game);
  assert.strictEqual(game.sandbox.__game.scene, 'title');
  assert.strictEqual(game.byId('game').hidden, false);
});

test('Escape also leaves while a button of the loading panel has focus', () => {
  const game = open3d();
  pressEscape(game, onPanel);
  assert.strictEqual(game.sandbox.__game.scene, 'title');
});

test('the Back button leaves the 3D fight', () => {
  const { sandbox, fire } = open3d();
  fire('load3dBack', 'click');
  assert.strictEqual(sandbox.__game.scene, 'title');
});

test('the second click of a double click on the select does not press Back on the loading panel', () => {
  const { sandbox, byId } = open3d();
  byId('load3dBack').handlers.click({ detail: 2 });
  assert.strictEqual(sandbox.__game.scene, 'fight3d');
  byId('load3dBack').handlers.click({ detail: 1 });
  assert.strictEqual(sandbox.__game.scene, 'title');
});

test('clicks and taps on the loading panel stay with its buttons', () => {
  const { emit } = open3d({ globals: { navigator: { maxTouchPoints: 5 } } });
  const cancelled = [];
  for (const type of ['mousedown', 'touchend']) emit(type, { target: onPanel, button: 0, preventDefault: () => cancelled.push(type) });
  assert.deepStrictEqual(cancelled, []);
});

test('a failed start offers Retry, which tries again', async () => {
  const { byId, fire } = open3d();
  await settle();
  assert.strictEqual(byId('load3dRetry').hidden, false);
  fire('load3dRetry', 'click');
  assert.strictEqual(byId('load3dRetry').hidden, true);
  await settle();
  assert.strictEqual(byId('load3dRetry').hidden, false);
});

function press3(game) {
  game.emit('keydown', { code: 'Digit3', key: '3' });
  game.sandbox.__step(1);
}

test('the title screen opens the 3D fighter select where 3D can run', () => {
  const game = open3d({ search: '' });
  press3(game);
  assert.strictEqual(game.sandbox.__game.scene, 'select3d');
});

test('the title screen offers no 3D fight without WebGL2, on a touch screen or from disk', () => {
  const games = [
    open3d({ search: '', webgl2: false }),
    open3d({ search: '', globals: { navigator: { maxTouchPoints: 5 } } }),
    loadGame(),
  ];
  for (const game of games) {
    press3(game);
    assert.strictEqual(game.sandbox.__game.scene, 'title');
  }
});

const isMusicOn = ({ stored }) => JSON.parse(stored.ntp_settings).music;

function pressM(game, target) {
  game.emit('keydown', { code: 'KeyM', key: 'm', target });
  game.sandbox.__step(1);
  game.emit('keyup', { code: 'KeyM' });
}

test('M turns the music off and on in the 3D fight, also while paused with the panel focused', () => {
  const game = open3d();
  pressM(game);
  assert.strictEqual(isMusicOn(game), false);
  game.emit('blur', {});
  pressM(game, onPanel);
  assert.strictEqual(isMusicOn(game), true);
});

test('a gamepad leave button already down does not leave until it is pressed again', () => {
  const buttons = Array.from({ length: 16 }, () => ({ pressed: false }));
  buttons[8].pressed = true;
  const pad = { connected: true, index: 0, mapping: 'standard', axes: [0, 0], buttons };
  const { sandbox } = open3d({ globals: { navigator: { getGamepads: () => [pad] } } });
  const stepWithButton = pressed => {
    buttons[8].pressed = pressed;
    sandbox.__step(1);
    return sandbox.__game.scene;
  };
  assert.deepStrictEqual([true, true, false, true].map(stepWithButton), ['fight3d', 'fight3d', 'fight3d', 'title']);
});

test('after Retry the focus is on the status line, not on a button a held Enter would press', async () => {
  const { byId, fire } = open3d();
  await settle();
  const focused = [];
  for (const id of ['load3dStatus', 'load3dBack', 'load3dRetry']) byId(id).focus = () => focused.push(id);
  fire('load3dRetry', 'click');
  assert.deepStrictEqual(focused, ['load3dStatus']);
});

test('the status is written after the panel is on screen, so that it is read out', () => {
  const timers = [];
  const { byId } = open3d({ globals: { setTimeout: callback => { timers.push(callback); } } });
  assert.strictEqual(byId('load3dStatus').textContent, '');
  timers.forEach(callback => callback());
  assert.match(byId('load3dStatus').textContent, /^Loading the fight/);
});

test('the 3D fight plays the fight music', () => {
  const { sandbox, emit, music } = open3d();
  emit('keydown', { code: 'KeyA', key: 'a' });
  sandbox.__step(1);
  music.noteTimes.length = 0;
  music.context.currentTime += 2;
  music.tick();
  const times = [...new Set(music.noteTimes)].sort((a, b) => a - b);
  const shortest = Math.min(...times.slice(1).map((time, i) => time - times[i]));
  assert.ok(Math.abs(shortest - 60 / 144 / 4) < 1e-6, `one music step lasts ${shortest}`);
});

test('the 3D fight music speeds up while someone is low, and every tick notes how low', () => {
  const game = open3d();
  const { sandbox, emit, music } = game;
  emit('keydown', { code: 'KeyA', key: 'a' });
  sandbox.__step(1);
  const measureStep = () => {
    music.noteTimes.length = 0;
    music.context.currentTime += 2;
    music.tick();
    const times = [...new Set(music.noteTimes)].sort((a, b) => a - b);
    return Math.min(...times.slice(1).map((time, i) => time - times[i]));
  };
  sandbox.__game.lowestShare3d = 0.25;
  assert.ok(Math.abs(measureStep() - 60 / (144 * 1.15) / 4) < 1e-6);
  sandbox.__step(1);    // the match is fresh, so both are at full health
  assert.strictEqual(sandbox.__game.lowestShare3d, 1);
  assert.ok(Math.abs(measureStep() - 60 / 144 / 4) < 1e-6);
});

test('a loading fight has no pause dialog, neither by P nor by the window losing focus', () => {
  const game = open3d();
  let shows = 0;
  game.byId('pause3d').showModal = () => shows++;
  game.emit('keydown', { code: 'KeyP', key: 'p' });
  game.sandbox.__step(1);
  game.emit('blur', {});
  assert.deepStrictEqual([shows, game.sandbox.__game.scene], [0, 'fight3d']);
});

test('Quit on the pause dialog and Title on the end dialog leave the 3D fight', () => {
  for (const button of ['pause3dQuit', 'end3dQuit']) {
    const { sandbox, fire } = open3d();
    fire(button, 'click');
    assert.strictEqual(sandbox.__game.scene, 'title', button);
  }
});

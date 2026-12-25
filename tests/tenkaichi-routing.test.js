// Which game PLAY and TRAINING open from the title: the 3D one where it can run, else the 2D one.
import test from 'node:test';
import assert from 'node:assert';
import { loadGame } from './harness.js';

const webAddress = search => ({ protocol: 'https:', host: 'ntp.example', search, pathname: '/' });
const diskAddress = { protocol: 'file:', host: '', search: '', pathname: '/index.html' };
const answering = (...queries) => query => ({ matches: queries.includes(query) });
const phone = { navigator: { maxTouchPoints: 5 }, matchMedia: answering('(pointer: coarse)') };
const touchLaptop = { navigator: { maxTouchPoints: 10 }, matchMedia: answering('(any-pointer: fine)') };

const BUTTONS = { play: 'titlePlay', training: 'titleTraining', edition: 'titleEdition' };
const onTitleButtons = { closest: selector => (selector.includes('#titleButtons') ? {} : null) };

function openTitle({ address = webAddress(''), globals, webgl2 } = {}) {
  const game = loadGame({ address, globals, webgl2 });
  const { sandbox, emit } = game;

  function press(code, target) {
    emit('keydown', { code, key: code.replace(/Key|Digit/, '').toLowerCase(), target });
    sandbox.__step(1);
    emit('keyup', { code });
  }

  // as a browser does: the button is told, and the game hears the mouse on the window
  function click(button) {
    emit('mousedown', { button: 0, target: onTitleButtons });
    game.fire(BUTTONS[button], 'click');
    sandbox.__step(1);
    emit('mouseup', { button: 0 });
  }

  const readTraining = () => (sandbox.__app.scene === 'select3d' ? sandbox.__state3d.isTraining : sandbox.__sel.training);

  // where an action on the title leads, and whether as training; comes back to the title
  function follow(action) {
    action();
    const opened = [sandbox.__app.scene, readTraining()];
    sandbox.__go('title');
    return opened;
  }

  const followBoth = () => [follow(() => click('play')), follow(() => click('training'))];
  return { ...game, press, click, follow, followBoth };
}

const GAME_3D = [['select3d', false], ['select3d', true]];
const GAME_2D = [['select', false], ['select', true]];

test('PLAY and TRAINING open the 3D game on a web address with WebGL2, by click and by key', () => {
  const { press, follow, followBoth } = openTitle();
  assert.deepStrictEqual(followBoth(), GAME_3D);
  assert.deepStrictEqual(['Enter', 'Space', 'KeyT'].map(code => follow(() => press(code))), [
    ['select3d', false], ['select3d', false], ['select3d', true],
  ]);
});

test('PLAY and TRAINING open the 2D game from disk', () => {
  assert.deepStrictEqual(openTitle({ address: diskAddress }).followBoth(), GAME_2D);
});

test('PLAY and TRAINING open the 2D game on a touch screen', () => {
  assert.deepStrictEqual(openTitle({ globals: phone }).followBoth(), GAME_2D);
});

test('a laptop with a touch screen, which also has a mouse, gets the 3D game', () => {
  assert.deepStrictEqual(openTitle({ globals: touchLaptop }).followBoth(), GAME_3D);
});

test('PLAY and TRAINING open the 2D game without WebGL2', () => {
  assert.deepStrictEqual(openTitle({ webgl2: false }).followBoth(), GAME_2D);
});

test('2D CLASSIC switches PLAY and TRAINING to the 2D game, and switching again brings 3D back', () => {
  const { press, click, follow, followBoth } = openTitle();
  click('edition');
  assert.deepStrictEqual(followBoth(), GAME_2D, 'the choice outlasts a visit to a select screen');
  click('edition');
  assert.deepStrictEqual(followBoth(), GAME_3D);
  press('Digit2');
  assert.deepStrictEqual(follow(() => press('Enter')), ['select', false]);
});

test('Enter and Space on a title button are left to that button, and other keys still reach the game', () => {
  const { sandbox, press, follow } = openTitle();
  assert.deepStrictEqual(['Enter', 'NumpadEnter', 'Space'].map(code => follow(() => press(code, onTitleButtons))[0]),
    ['title', 'title', 'title']);
  assert.deepStrictEqual(follow(() => press('KeyT', onTitleButtons)), ['select3d', true]);
  assert.strictEqual(sandbox.__app.scene, 'title');
});

test('the switch says which game PLAY opens', () => {
  const { sandbox, click, byId } = openTitle();
  const readState = () => {
    sandbox.__step(1);
    return byId('titleEditionState').textContent;
  };
  const before = readState();
  click('edition');
  assert.notStrictEqual(readState(), before);
});

const createPad = () => ({ index: 0, connected: true, mapping: 'standard', axes: [0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false })) });

function openWithPad() {
  const pad = createPad();
  const game = openTitle({ globals: { navigator: { getGamepads: () => [pad] } } });
  const hold = (button, isDown) => {
    pad.buttons[button].pressed = isDown;
    game.sandbox.__step(1);
  };
  return { ...game, hold };
}

test('A and Start on a gamepad press PLAY', () => {
  for (const button of [0, 9]) {
    const { sandbox, hold } = openWithPad();
    hold(button, false);
    hold(button, true);
    assert.deepStrictEqual([sandbox.__app.scene, sandbox.__state3d.isTraining], ['select3d', false], `button ${button}`);
  }
});

test('a gamepad button still held on the way back to the title presses nothing', () => {
  const { sandbox, hold } = openWithPad();
  hold(0, false);
  sandbox.__go('select3d');
  hold(0, true);
  sandbox.__go('title');
  hold(0, true);
  assert.strictEqual(sandbox.__app.scene, 'title');
  hold(0, false);
  hold(0, true);
  assert.strictEqual(sandbox.__app.scene, 'select3d');
});

test('a gamepad presses nothing under the open online dialog', () => {
  const { sandbox, hold, byId } = openWithPad();
  byId('online').open = true;
  hold(0, false);
  hold(0, true);
  assert.strictEqual(sandbox.__app.scene, 'title');
});

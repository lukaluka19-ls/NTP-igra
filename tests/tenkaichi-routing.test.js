// Which game PLAY and TRAINING open from the title: the 3D one where it can run, else the 2D one.
import test from 'node:test';
import assert from 'node:assert';
import { loadGame } from './harness.js';

const webAddress = search => ({ protocol: 'https:', host: 'ntp.example', search, pathname: '/' });
const diskAddress = { protocol: 'file:', host: '', search: '', pathname: '/index.html' };
const touchScreen = { navigator: { maxTouchPoints: 5 } };

// the centres of the title screen's buttons, in game pixels
const BUTTONS = { play: [640, 625], training: [380, 625], edition: [160, 625] };

function openTitle({ address = webAddress(''), globals, webgl2 } = {}) {
  const game = loadGame({ address, globals, webgl2 });
  const { sandbox, emit } = game;

  function press(code) {
    emit('keydown', { code, key: code.replace(/Key|Digit/, '').toLowerCase() });
    sandbox.__step(1);
    emit('keyup', { code });
  }

  function click(button) {
    const [clientX, clientY] = BUTTONS[button];
    emit('mousedown', { button: 0, clientX, clientY, timeStamp: 5000 });
    sandbox.__step(1);
    emit('mouseup', { button: 0 });
  }

  // where an action on the title leads, and whether as training; comes back to the title
  function follow(action) {
    action();
    const opened = [sandbox.__game.scene, sandbox.__sel.training];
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
  assert.deepStrictEqual(openTitle({ globals: touchScreen }).followBoth(), GAME_2D);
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

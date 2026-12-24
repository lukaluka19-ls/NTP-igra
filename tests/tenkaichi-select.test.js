import test from 'node:test';
import assert from 'node:assert';
import { GRID_BUTTONS } from '../src/tenkaichi/input/bindings.js';
import { COLUMNS, RANDOM, createPicking, drawOpponent, moveCursor } from '../src/tenkaichi/scenes/picking.js';
import { createSelectScreen } from '../src/tenkaichi/scenes/selectScreen.js';
import { loadGame } from './harness.js';
import MODELS from '../tools/models/roster.json' with { type: 'json' };

// 18 fighters, as in the game: two full rows and four in the last
const keys = Array.from({ length: 18 }, (_, i) => `f${i}`);
const roster = ({ locked = [] } = {}) =>
  keys.map(key => ({ key, name: key.toUpperCase(), picture: `${key}.png`, isPlayable: !locked.includes(key), note: '' }));

test('the cursor moves by one across and by a row up and down, and stays inside the grid', () => {
  const moves = [
    [0, 'left', 0], [0, 'right', 1], [17, 'right', 17], [3, 'up', 3], [3, 'down', 3 + COLUMNS],
    [10, 'up', 10 - COLUMNS], [13, 'down', 13], [5, 'home', 0], [5, 'end', 17],
  ];
  for (const [from, direction, to] of moves) assert.strictEqual(moveCursor(from, direction, 18), to, `${from} ${direction}`);
});

test('you are picked first and then the opponent, who starts the fight', () => {
  const picking = createPicking(roster());
  picking.point(2);
  assert.deepStrictEqual(picking.pick(), { outcome: 'next' });
  assert.strictEqual(picking.read().step, 'opponent');
  picking.point(5);
  assert.deepStrictEqual(picking.pick(), { outcome: 'fight', keys: ['f2', 'f5'] });
});

test('only the opponent step has Random, where the cursor starts when there was no one before', () => {
  const picking = createPicking(roster());
  picking.move('end');
  assert.deepStrictEqual([picking.read().cursor, picking.read().count], [17, 18]);
  picking.pick();
  assert.deepStrictEqual([picking.read().cursor, picking.read().count], [18, 19]);
});

test('back returns to choosing yourself with the cursor on your pick, and then has nowhere to go', () => {
  const picking = createPicking(roster());
  picking.point(9);
  picking.pick();
  picking.point(1);
  assert.strictEqual(picking.back(), true);
  assert.deepStrictEqual([picking.read().step, picking.read().cursor, picking.read().count], ['player', 9, 18]);
  assert.strictEqual(picking.back(), false);
});

test('the last two picks are where the cursor starts', () => {
  const picking = createPicking(roster(), ['f4', 'f11']);
  assert.strictEqual(picking.read().cursor, 4);
  picking.pick();
  assert.strictEqual(picking.read().cursor, 11);
});

test('a fighter who cannot be played is refused at both steps', () => {
  const picking = createPicking(roster({ locked: ['f1'] }));
  picking.point(1);
  assert.deepStrictEqual(picking.pick(), { outcome: 'refused' });
  assert.strictEqual(picking.read().step, 'player');
  picking.point(0);
  picking.pick();
  picking.point(1);
  assert.deepStrictEqual(picking.pick(), { outcome: 'refused' });
});

test('Random draws someone who can be played and is not you, however the number falls', () => {
  const fighters = roster({ locked: ['f0', 'f7', 'f17'] });
  const drawn = new Set(Array.from({ length: 1000 }, (_, i) => drawOpponent(fighters, 'f3', () => i / 1000)));
  drawn.add(drawOpponent(fighters, 'f3', () => 0.9999999));
  const expected = keys.filter(key => !['f0', 'f7', 'f17', 'f3'].includes(key));
  assert.deepStrictEqual([...drawn].sort(), expected.sort());
});

test('Random draws you when no one else can be played', () => {
  const fighters = roster({ locked: keys.slice(1) });
  assert.strictEqual(drawOpponent(fighters, 'f0', () => 0.5), 'f0');
});

test('picking the Random option starts the fight against a fighter, not against Random', () => {
  const picking = createPicking(roster(), [null, null], () => 0);
  picking.pick();
  const { keys: [, opponent] } = picking.pick();
  assert.notStrictEqual(opponent, RANDOM);
  assert.strictEqual(opponent, 'f1');
});

// just enough of an element
function createElement(page) {
  const handlers = {}, attributes = {};
  const element = {
    open: false, textContent: '', hidden: false, tabIndex: 0, src: '', attributes,
    addEventListener: (type, handler) => { handlers[type] = handler; },
    fire: (type, event) => handlers[type]?.({ preventDefault() {}, ...event }),
    setAttribute: (name, value) => { attributes[name] = value; },
    toggleAttribute: (name, isOn) => { attributes[name] = isOn; },
    focus: () => {
      page.focused = element;
      element.fire('focus');
    },
    click: () => element.fire('click', { detail: 0 }),
    scrollIntoView: () => {},
    showModal: () => { element.open = true; },
    close: () => { element.open = false; },
  };
  return element;
}

const createPad = () => ({ index: 0, axes: [0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false })) });

function openScreen({ previous = [null, null], locked, arena = 'river' } = {}) {
  const page = { focused: null };
  const make = () => createElement(page);
  const arenas = ['river', 'rooftop', 'random'].map(key => ({ key, label: key, input: Object.assign(make(), { type: 'radio' }) }));
  const elements = {
    dialog: make(), heading: make(), status: make(), back: make(), picture: make(), name: make(),
    options: Array.from({ length: 19 }, make), arenas,
  };
  // as a browser does: the focus goes to the button marked for it, else to the first one
  elements.dialog.showModal = () => {
    elements.dialog.open = true;
    (elements.options.find(option => option.autofocus) ?? elements.options[0]).focus();
  };
  const heard = { fights: [], leaves: 0, music: 0, refused: 0, arenas: [] };
  const screen = createSelectScreen(elements, {
    start: pair => heard.fights.push(pair),
    leave: () => heard.leaves++,
    toggleMusic: () => heard.music++,
    wake: () => {},
    moved: () => {},
    picked: () => {},
    refused: () => heard.refused++,
    chooseArena: key => heard.arenas.push(key),
  });
  screen.open(roster({ locked }), previous, arena);
  const press = (code, more) => elements.dialog.fire('keydown', { code, target: page.focused, ...more });
  const pad = createPad();
  const tapPad = button => {
    pad.buttons[button].pressed = true;
    screen.handle(pad);
    pad.buttons[button].pressed = false;
    screen.handle(pad);
  };
  screen.handle(pad);
  const focused = () => elements.options.indexOf(page.focused);
  return { screen, elements, heard, page, press, pad, tapPad, focused };
}

test('arrows and W A S D move the focus through the grid, and Home and End jump', () => {
  const { press, focused, elements } = openScreen();
  assert.strictEqual(focused(), 0);
  const steps = [['ArrowRight', 1], ['KeyD', 2], ['ArrowDown', 9], ['KeyS', 16], ['ArrowUp', 9], ['KeyA', 8], ['End', 17], ['Home', 0]];
  for (const [code, index] of steps) {
    press(code);
    assert.strictEqual(focused(), index, code);
  }
  assert.deepStrictEqual(elements.options.map(option => option.tabIndex), [0, ...Array(18).fill(-1)]);
});

test('the focus starts on the last pick, though opening a dialog focuses a button by itself', () => {
  const { focused } = openScreen({ previous: ['f9', 'f2'] });
  assert.strictEqual(focused(), 9);
});

test('a keyboard picks both fighters: the click that Enter gives, twice over', () => {
  const { press, page, heard, elements, focused } = openScreen();
  press('ArrowRight');
  page.focused.click();
  assert.strictEqual(elements.heading.textContent, 'Choose your opponent');
  assert.strictEqual(focused(), 18);    // Random
  press('ArrowLeft');
  page.focused.click();
  assert.deepStrictEqual(heard.fights, [['f1', 'f17']]);
});

test('Enter or Space held over from the pick before is not let through to a button', () => {
  const { elements } = openScreen();
  const stopped = code => {
    let wasStopped = false;
    elements.dialog.fire('keydown', { code, repeat: true, preventDefault: () => { wasStopped = true; } });
    return wasStopped;
  };
  assert.deepStrictEqual(['Enter', 'Space'].map(stopped), [true, true]);
});

test('the second click of a double click does not pick the opponent', () => {
  const { elements, heard } = openScreen();
  elements.options[4].fire('click', { detail: 1 });
  elements.options[4].fire('click', { detail: 2 });
  assert.deepStrictEqual(heard.fights, []);
});

test('the Back button steps back to your fighter and then leaves', () => {
  const { elements, heard, focused } = openScreen();
  elements.options[4].click();
  elements.back.click();
  assert.deepStrictEqual([elements.heading.textContent, focused(), heard.leaves], ['Choose your fighter', 4, 0]);
  elements.back.click();
  assert.strictEqual(heard.leaves, 1);
});

test('stepping back to choosing yourself says so in the status, which screen readers hear', () => {
  const { elements } = openScreen();
  elements.options[4].click();
  elements.back.click();
  assert.strictEqual(elements.status.textContent, elements.heading.textContent);
});

test('a key with Ctrl, Alt or Meta is left to the browser', () => {
  const { press, focused, heard, elements } = openScreen();
  let stopped = 0;
  for (const modifier of ['ctrlKey', 'altKey', 'metaKey']) {
    for (const code of ['KeyD', 'KeyM', 'Home', 'ArrowRight']) press(code, { [modifier]: true, preventDefault: () => stopped++ });
  }
  assert.deepStrictEqual([focused(), heard.music, stopped, elements.options[0].tabIndex], [0, 0, 0, 0]);
});

test('Escape and a browser closing the dialog leave from either step', () => {
  for (const escape of [dialog => dialog.fire('cancel'), dialog => {
    dialog.open = false;
    dialog.fire('close');
  }]) {
    const { elements, heard } = openScreen();
    elements.options[4].click();
    escape(elements.dialog);
    assert.strictEqual(heard.leaves, 1);
  }
});

test('the dialog closing because the screen was left is not taken for leaving', () => {
  const { screen, elements, heard } = openScreen();
  screen.close();
  elements.dialog.fire('close');
  assert.deepStrictEqual([elements.dialog.open, heard.leaves], [false, 0]);
});

test('a gamepad moves with the D-pad and the stick, picks with A, steps back with B and leaves with Back', () => {
  const { screen, pad, tapPad, focused, heard } = openScreen();
  tapPad(GRID_BUTTONS.right[0]);
  tapPad(GRID_BUTTONS.down[0]);
  assert.strictEqual(focused(), 1 + COLUMNS);
  pad.axes = [-1, 0];
  screen.handle(pad);
  screen.handle(pad);    // a stick held over moves once
  pad.axes = [0, 0];
  screen.handle(pad);
  assert.strictEqual(focused(), COLUMNS);
  tapPad(GRID_BUTTONS.confirm[0]);
  assert.strictEqual(focused(), 18);
  tapPad(GRID_BUTTONS.back[0]);
  assert.strictEqual(focused(), COLUMNS);
  tapPad(GRID_BUTTONS.leave[0]);
  assert.strictEqual(heard.leaves, 1);
});

test('A on the focused Back button steps back instead of picking', () => {
  const { elements, tapPad, heard } = openScreen();
  elements.options[4].click();
  elements.back.focus();
  tapPad(GRID_BUTTONS.confirm[0]);
  assert.deepStrictEqual([elements.heading.textContent, heard.fights], ['Choose your fighter', []]);
});

test('a button already down on a newly opened screen does nothing until pressed again', () => {
  const { screen, pad, tapPad, elements } = openScreen();
  screen.close();
  screen.open(roster(), [null, null]);
  pad.buttons[GRID_BUTTONS.confirm[0]].pressed = true;
  screen.handle(pad);
  screen.handle(pad);
  assert.strictEqual(elements.heading.textContent, 'Choose your fighter');
  pad.buttons[GRID_BUTTONS.confirm[0]].pressed = false;
  screen.handle(pad);
  tapPad(GRID_BUTTONS.confirm[0]);
  assert.strictEqual(elements.heading.textContent, 'Choose your opponent');
});

test('M turns the music on or off once, and a locked fighter is refused', () => {
  const { elements, press, heard } = openScreen({ locked: ['f0'] });
  press('KeyM');
  press('KeyM', { repeat: true });
  elements.options[0].click();
  assert.deepStrictEqual([heard.music, heard.refused, elements.options[0].attributes['aria-disabled']], [1, 1, 'true']);
});

const listChecked = elements => elements.arenas.filter(({ input }) => input.checked).map(({ key }) => key);

test('the screen opens with the arena chosen last, and picking one of its radio buttons chooses it', () => {
  const { elements, heard } = openScreen({ arena: 'rooftop' });
  assert.deepStrictEqual(listChecked(elements), ['rooftop']);
  elements.arenas[2].input.fire('change');
  assert.deepStrictEqual(heard.arenas, ['random']);
});

test('Y on a gamepad goes round the arenas', () => {
  const { elements, heard, tapPad, focused } = openScreen();
  for (let i = 0; i < 3; i++) tapPad(GRID_BUTTONS.arena[0]);
  assert.deepStrictEqual(heard.arenas, ['rooftop', 'random', 'river']);
  assert.deepStrictEqual([listChecked(elements), focused()], [['river'], 0]);
});

test('arrows on an arena\'s radio button are the radio group\'s, not the grid\'s', () => {
  const { elements, press, focused } = openScreen();
  let stopped = 0;
  press('ArrowRight', { target: elements.arenas[0].input, preventDefault: () => stopped++ });
  assert.deepStrictEqual([focused(), stopped], [0, 0]);
});

// ---------- in the built game ----------
const webAddress = search => ({ protocol: 'https:', host: 'ntp.example', search, pathname: '/' });
const quiet = { console: { ...console, error: () => {} } };

// the select screen builds its buttons when first opened, so they are caught as it appends them
function press3d(game) {
  game.emit('keydown', { code: 'Digit3', key: '3' });
  game.sandbox.__step(1);
}

function openSelect(search = '', browser = {}) {
  const game = loadGame({ address: webAddress(search), globals: { ...quiet, ...browser } });
  const options = [];
  game.byId('select3dFighters').append = (...added) => options.push(...added);
  const radios = [], { createElement: create } = game.sandbox.document;    // the arenas', in the order shown
  game.sandbox.document.createElement = tag => {
    const element = create(tag);
    if (tag === 'input') radios.push(element);
    return element;
  };
  if (game.sandbox.__game.scene === 'title') press3d(game);
  const choose = index => options[index].handlers.click({ detail: 1 });
  return { ...game, options, choose, radios };
}

const scene = game => game.sandbox.__game.scene;
const chosen = game => [...game.sandbox.__sel.keys3d];
const indexOf = (game, key) => game.sandbox.__chars.findIndex(character => character.key === key);

test('the select has a button for every fighter and one for Random', () => {
  const game = openSelect();
  assert.strictEqual(game.options.length, game.sandbox.__chars.length + 1);
});

// a context that draws nothing, with just the answers three.js needs to set itself up
function createBlankContext() {
  const answers = {
    getShaderPrecisionFormat: () => ({ precision: 1 }),
    getContextAttributes: () => ({}),
    getExtension: () => null,
    getSupportedExtensions: () => [],
    getParameter: name => (name === 'VERSION' ? 'WebGL 2.0' : new Int32Array(4)),
  };
  const isConstant = key => /^[A-Z0-9_]+$/.test(String(key));
  return new Proxy({}, { get: (_, key) => answers[key] ?? (isConstant(key) ? String(key) : () => ({})) });
}

// the select in a browser whose 3D fight gets as far as asking for its files, none of which arrive
function openSelectWithLoading() {
  const asked = [];
  const browser = {
    AbortController, AbortSignal, Headers,
    Request: class { constructor(url) { this.url = url; } },
    fetch: ({ url }) => {
      asked.push(url);
      return new Promise(() => {});
    },
    clearTimeout: () => {},
    document: {
      createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, set src(url) { asked.push(url); } }),
    },
  };
  const game = openSelect('', browser);
  game.byId('view3d').getContext = createBlankContext;
  return { ...game, asked };
}

const listFighterRequests = asked => asked.filter(file => /heads|fighters/.test(file));

test('the 3D fight loads the two chosen fighters, you first', async () => {
  const game = openSelectWithLoading();
  game.choose(indexOf(game, 'gari'));
  game.choose(indexOf(game, 'kofi'));
  await new Promise(resolve => setImmediate(resolve));
  assert.deepStrictEqual(listFighterRequests(game.asked), [
    `tenkaichi/fighters/${MODELS.gari}.glb`, 'images/heads/gari.png',
    `tenkaichi/fighters/${MODELS.kofi}.glb`, 'images/heads/kofi.png',
  ]);
});

const findCursor = game => game.options.findIndex(option => option.tabIndex === 0);

test('Choose fighters on the end screen comes back to the select, with the cursor on the last picks', () => {
  const game = openSelect();
  game.choose(indexOf(game, 'gari'));
  game.choose(indexOf(game, 'kofi'));
  game.fire('end3dSelect', 'click');
  assert.strictEqual(scene(game), 'select3d');
  assert.strictEqual(game.byId('view3d').hidden, true);
  assert.strictEqual(findCursor(game), indexOf(game, 'gari'));
  game.choose(findCursor(game));
  assert.strictEqual(findCursor(game), indexOf(game, 'kofi'));
  game.choose(findCursor(game));
  assert.deepStrictEqual([scene(game), chosen(game)], ['fight3d', ['gari', 'kofi']]);
});

test('Choose fighters on the pause dialog of training comes back to the select with training still on', () => {
  const game = openSelect();
  game.sandbox.__sel.training = true;    // as an address with &training leaves it
  game.choose(indexOf(game, 'gari'));
  game.choose(indexOf(game, 'kofi'));
  game.sandbox.__sel.training = false;    // the match is what says it is training
  game.fire('pause3dSelect', 'click');
  assert.deepStrictEqual([scene(game), game.sandbox.__sel.training], ['select3d', true]);
});

test('a plain ?3d address opens the select, carrying &training; a name or &bench goes to the fight', () => {
  const open = search => loadGame({ address: webAddress(search), globals: quiet }).sandbox;
  const opened = search => [open(search).__game.scene, open(search).__sel.training];
  assert.deepStrictEqual(opened('?3d'), ['select3d', false]);
  assert.deepStrictEqual(opened('?3d&training'), ['select3d', true]);
  assert.deepStrictEqual(opened('?3d=neven'), ['fight3d', false]);
  assert.deepStrictEqual(opened('?3d&bench'), ['fight3d', false]);
});

test('the benchmark asked for by the address is run once, not on the fights after it', () => {
  const game = openSelect('?3d&bench');    // the address goes straight into the benchmark
  assert.deepStrictEqual({ ...game.sandbox.__bench }, { done: false });
  game.sandbox.__bench = null;
  game.fire('pause3dQuit', 'click');
  press3d(game);
  game.choose(indexOf(game, 'gari'));
  game.choose(indexOf(game, 'kofi'));
  assert.deepStrictEqual([scene(game), game.sandbox.__bench], ['fight3d', null]);
});

test('the title screen offers 3D without the training that 2D was last played with', () => {
  const game = loadGame({ address: webAddress(''), globals: quiet });
  game.sandbox.__sel.training = true;
  game.emit('keydown', { code: 'Digit3', key: '3' });
  game.sandbox.__step(1);
  assert.deepStrictEqual([scene(game), game.sandbox.__sel.training], ['select3d', false]);
});

test('Escape on the select leaves for the title, and leaving any scene runs its leave', () => {
  const game = openSelect();
  let closes = 0;
  game.byId('select3d').close = () => closes++;
  game.fire('select3d', 'cancel');
  assert.deepStrictEqual([scene(game), closes], ['title', 1]);
});

const listArenaRequests = asked => asked.filter(file => file.includes('arena/'));

test('the fight is built in the arena chosen: the river asks for its files, and the roof for none', async () => {
  const fight = async radio => {
    const game = openSelectWithLoading();
    game.radios[radio].handlers.change();
    game.choose(indexOf(game, 'gari'));
    game.choose(indexOf(game, 'kofi'));
    await new Promise(resolve => setImmediate(resolve));
    return { arena: game.sandbox.__sel.arena3d, hasFiles: listArenaRequests(game.asked).length > 0 };
  };
  assert.deepStrictEqual(await fight(0), { arena: 'river', hasFiles: true });
  assert.deepStrictEqual(await fight(1), { arena: 'rooftop', hasFiles: false });
});

test('a ?3d address may name the arena', () => {
  const game = loadGame({ address: webAddress('?3d=djox&arena=rooftop'), globals: quiet });
  assert.strictEqual(game.sandbox.__sel.arena3d, 'rooftop');
});

import test from 'node:test';
import assert from 'node:assert';
import { PAD_BUTTONS } from '../../src/tenkaichi/input/bindings.js';
import { END_TICKS, advanceFlight, createFlight } from '../../src/tenkaichi/scenes/flight.js';
import { createMatchScreens, describeResult } from '../../src/tenkaichi/scenes/matchScreens.js';
import { IDLE_INPUT } from '../../src/tenkaichi/sim/input.js';

// just enough of a button and a dialog
function createElement(page) {
  const handlers = {};
  const element = {
    open: false, textContent: '', checked: false, hidden: false, value: '',
    addEventListener: (type, handler) => { handlers[type] = handler; },
    fire: (type, event) => handlers[type]?.({ preventDefault() {}, ...event }),
    focus: () => {
      page.focused = element;
      element.fire('focus');
    },
    click: () => element.fire('click'),
    showModal: () => { element.open = true; },
    close: () => { element.open = false; },
  };
  return element;
}

const createPad = () => ({ index: 0, axes: [0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false })) });
const BUTTON = { a: 0, back: PAD_BUTTONS.leave, start: 9, down: 13 };

// link: to the others of an online match
function openScreens({ blocked = false, link = null } = {}) {
  const page = { focused: null };
  const make = () => createElement(page);
  const makeMode = value => {
    const mode = Object.assign(make(), { value });
    mode.click = () => {
      mode.checked = true;
      mode.fire('change');
    };
    return mode;
  };
  const training = make();
  // a checkbox turns over when clicked, and says so
  training.click = () => {
    training.checked = !training.checked;
    training.fire('change');
  };
  const pause = {
    dialog: make(), resume: make(), restart: make(), select: make(), quit: make(),
    practice: make(), online: make(), training, dummy: make(), modes: ['stand', 'block', 'attack', 'fight'].map(makeMode),
  };
  const end = {
    dialog: make(), heading: make(), detail: make(), line: make(), party: make(), rematch: make(), watch: make(), select: make(), quit: make(),
  };
  const heard = { quits: 0, choices: 0, music: 0, usedUp: 0, rematches: 0, winners: [] };
  const screens = createMatchScreens({ pause, end }, {
    quit: () => heard.quits++,
    chooseFighters: () => heard.choices++,
    toggleMusic: () => heard.music++,
    useUpKeys: () => heard.usedUp++,
    announce: match => heard.winners.push(match.result.winner),
    showMoves: () => {},
    askRematch: () => heard.rematches++,
    describeRematch: () => 'Someone wants a rematch.',
  });
  let seed = 0;
  const flight = createFlight(['djox', 'rajs'], () => ++seed, { link });
  screens.open(flight, ['Djox', 'Rajs']);
  screens.setBlocked(blocked);

  const pad = createPad();
  // one tick as the scene runs it
  const tick = (pressed = {}) => {
    screens.handle(pressed, pad);
    advanceFlight(flight, IDLE_INPUT);
    screens.show();
  };
  const tapPad = button => {
    pad.buttons[button].pressed = true;
    tick();
    pad.buttons[button].pressed = false;
    tick();
  };
  tick();
  return { screens, flight, page, pause, end, heard, pad, tick, tapPad };
}

const knockOut = game => {
  game.flight.match.fighters[1].health = 0;
  for (let i = 0; i < END_TICKS; i++) game.tick();
};
const waitOutQuiet = game => {
  for (let i = 0; i < 18; i++) game.tick();
};

test('P or Escape pauses with the focus on Resume, the match stands, and Resume moves it on', () => {
  for (const code of ['KeyP', 'Escape']) {
    const { flight, page, pause, heard, tick } = openScreens();
    tick({ [code]: true });
    const stoodAt = flight.match.tick;
    tick();
    assert.deepStrictEqual([pause.dialog.open, flight.paused, flight.match.tick], [true, true, stoodAt], code);
    assert.strictEqual(page.focused, pause.resume);
    pause.resume.click();
    assert.deepStrictEqual([pause.dialog.open, flight.paused], [false, false]);
    assert.strictEqual(heard.usedUp, 1);
    tick();
    assert.strictEqual(flight.match.tick, stoodAt + 1);
  }
});

test('Escape in the pause dialog, a browser closing it and P pressed in it all resume', () => {
  const ways = [
    dialog => dialog.fire('cancel'),
    dialog => {
      dialog.open = false;
      dialog.fire('close');
    },
    dialog => dialog.fire('keydown', { code: 'KeyP' }),
  ];
  for (const leaveDialog of ways) {
    const { flight, pause, tick } = openScreens();
    tick({ KeyP: true });
    leaveDialog(pause.dialog);
    assert.deepStrictEqual([pause.dialog.open, flight.paused], [false, false]);
  }
});

test('M pressed in a dialog turns the music on or off, and a held key does it once', () => {
  const { screens, pause, heard } = openScreens();
  screens.pause();
  pause.dialog.fire('keydown', { code: 'KeyM' });
  pause.dialog.fire('keydown', { code: 'KeyM', repeat: true });
  assert.strictEqual(heard.music, 1);
});

test('the right stick scrolls a dialog that does not fit, as far as it is pushed, and not at rest', () => {
  const { screens, pause, pad, tick } = openScreens();
  const scrolled = [];
  pause.dialog.scrollBy = (x, y) => scrolled.push(Math.sign(y));
  screens.pause();
  for (const tilt of [0.1, 1, 1, -1, 0]) {
    pad.axes = [0, 0, 0, tilt];
    tick();
  }
  assert.deepStrictEqual(scrolled, [1, 1, -1]);
});

// whether the dialog kept a key from doing what the browser does with it
function isStopped(dialog, code, repeat = false) {
  let stopped = false;
  dialog.fire('keydown', { code, repeat, preventDefault: () => { stopped = true; } });
  return stopped;
}

const PRESSING = ['Space', 'Enter', 'NumpadEnter'];

test('a key held on the way into a dialog neither presses its buttons nor closes it', () => {
  const game = openScreens();
  const { screens, pause, end } = game;
  const readHeld = dialog => [...PRESSING, 'Escape', 'Tab'].map(code => isStopped(dialog, code, true));
  screens.pause();
  assert.deepStrictEqual(readHeld(pause.dialog), [true, true, true, true, false]);
  pause.resume.click();
  knockOut(game);
  for (let i = 0; i < 60; i++) game.tick();
  assert.deepStrictEqual(readHeld(end.dialog), [true, true, true, true, false]);
});

test('Space and Enter still being pressed as the end screen comes up are ignored for 18 ticks', () => {
  const game = openScreens();
  const { flight, end, tick } = game;
  flight.match.fighters[1].health = 0;
  while (!end.dialog.open) tick();
  const readPresses = () => PRESSING.map(code => isStopped(end.dialog, code));
  assert.deepStrictEqual(readPresses(), [true, true, true]);
  assert.strictEqual(isStopped(end.dialog, 'Escape'), false);
  for (let i = 0; i < 17; i++) tick();
  assert.deepStrictEqual(readPresses(), [true, true, true]);
  tick();
  assert.deepStrictEqual(readPresses(), [false, false, false]);
});

test('the pause dialog takes Space and Enter at once', () => {
  const { screens, pause } = openScreens();
  screens.pause();
  assert.deepStrictEqual(PRESSING.map(code => isStopped(pause.dialog, code)), [false, false, false]);
});

test('a gamepad pauses, moves between the buttons, restarts and resumes', () => {
  for (const button of [BUTTON.start, BUTTON.back]) {
    const { flight, page, pause, tapPad } = openScreens();
    tapPad(button);
    assert.strictEqual(flight.paused, true);
    tapPad(button);
    assert.strictEqual(flight.paused, false);

    const first = flight.match;
    tapPad(button);
    tapPad(BUTTON.down);
    assert.strictEqual(page.focused, pause.restart);
    tapPad(BUTTON.a);
    assert.deepStrictEqual([flight.match === first, flight.paused, pause.dialog.open], [false, false, false]);
  }
});

test('the focus goes round the buttons from wherever Tab left it', () => {
  const { page, pause, screens, tapPad } = openScreens();
  screens.pause();
  pause.training.focus();
  tapPad(BUTTON.down);
  assert.strictEqual(page.focused, pause.resume);
});

test('the training box starts a training match, waits for Resume and offers the dummy modes', () => {
  const { flight, page, pause, screens, tapPad } = openScreens();
  screens.pause();
  assert.deepStrictEqual([pause.training.checked, pause.dummy.hidden], [false, true]);
  const first = flight.match;
  pause.training.focus();
  tapPad(BUTTON.a);
  assert.notStrictEqual(flight.match, first);
  assert.deepStrictEqual([flight.match.isTraining, flight.paused, pause.dialog.open, pause.dummy.hidden], [true, true, true, false]);
  assert.strictEqual(pause.modes[0].checked, true);
  tapPad(BUTTON.down);
  tapPad(BUTTON.down);
  assert.strictEqual(page.focused, pause.modes[1]);
  tapPad(BUTTON.a);
  assert.strictEqual(flight.dummy, 'block');
  pause.restart.click();
  assert.deepStrictEqual([flight.match.isTraining, flight.dummy], [true, 'block']);
});

test('Restart starts another match from the pause dialog, and Quit leaves', () => {
  const { flight, pause, heard, tick, screens } = openScreens();
  flight.match.fighters[0].health = 40;
  screens.pause();
  pause.restart.click();
  tick();
  assert.deepStrictEqual([flight.match.seed, flight.match.fighters[0].health, pause.dialog.open], [2, 150, false]);
  screens.pause();
  pause.quit.click();
  assert.strictEqual(heard.quits, 1);
});

test('the end screen comes up a moment after the result, on Rematch, and names the winner once', () => {
  const game = openScreens();
  const { flight, page, end, heard, tick } = game;
  flight.match.fighters[1].health = 0;
  tick();
  assert.strictEqual(end.dialog.open, false);
  knockOut(game);
  assert.strictEqual(end.dialog.open, true);
  assert.strictEqual(page.focused, end.rematch);
  assert.strictEqual(end.heading.textContent, 'Djox wins');
  tick();
  assert.deepStrictEqual(heard.winners, [0]);
});

test('a finished match cannot be paused, Rematch starts anew, and Title or Escape leaves', () => {
  const game = openScreens();
  const { screens, flight, pause, end, heard, tick } = game;
  knockOut(game);
  screens.pause();
  tick({ KeyP: true });
  assert.deepStrictEqual([flight.paused, pause.dialog.open, end.dialog.open], [false, false, true]);
  end.rematch.click();
  assert.deepStrictEqual([end.dialog.open, flight.match.result, flight.match.fighters[1].health], [false, null, 150]);
  knockOut(game);
  assert.strictEqual(heard.winners.length, 2);
  end.quit.click();
  end.dialog.fire('cancel');
  assert.strictEqual(heard.quits, 2);
});

test('A already held when the end screen comes up does not press Rematch until pressed again', () => {
  const game = openScreens();
  const { flight, end, pad, tick, tapPad } = game;
  const first = flight.match;
  pad.buttons[BUTTON.a].pressed = true;
  knockOut(game);
  tick();
  assert.deepStrictEqual([end.dialog.open, flight.match === first], [true, true]);
  pad.buttons[BUTTON.a].pressed = false;
  waitOutQuiet(game);
  tapPad(BUTTON.a);
  assert.notStrictEqual(flight.match, first);
});

test('A and a mouse click in the first 18 ticks of the end screen do not choose, and later they do', () => {
  const game = openScreens();
  const { flight, end, heard, tick, tapPad } = game;
  flight.match.fighters[1].health = 0;
  while (!end.dialog.open) tick();
  const first = flight.match;
  const click = button => button.fire('click', { detail: 1 });
  tapPad(BUTTON.a);    // still flying up
  [end.rematch, end.select, end.quit].forEach(click);
  assert.deepStrictEqual([flight.match === first, heard.choices, heard.quits], [true, 0, 0]);
  waitOutQuiet(game);
  [end.select, end.quit, end.rematch].forEach(click);
  assert.deepStrictEqual([flight.match === first, heard.choices, heard.quits], [false, 1, 1]);
});

test('the pause dialog takes a click at once and offers to choose other fighters', () => {
  const { screens, page, pause, heard, tapPad } = openScreens();
  screens.pause();
  tapPad(BUTTON.down);
  tapPad(BUTTON.down);
  assert.strictEqual(page.focused, pause.select);
  tapPad(BUTTON.a);
  pause.select.fire('click', { detail: 1 });
  assert.strictEqual(heard.choices, 2);
});

test('while something else is up neither screen shows, and a pause asked for then shows afterwards', () => {
  const { screens, flight, pause, tick } = openScreens({ blocked: true });
  tick({ KeyP: true });
  assert.strictEqual(flight.paused, false);
  screens.pause();                     // as when the window loses focus while loading
  assert.strictEqual(pause.dialog.open, false);
  screens.setBlocked(false);
  assert.strictEqual(pause.dialog.open, true);
  screens.setBlocked(true);            // the graphics context is lost
  assert.strictEqual(pause.dialog.open, false);
});

test('a gamepad goes from Rematch to Choose fighters on the end screen and presses it', () => {
  const game = openScreens();
  const { page, end, heard, tapPad } = game;
  knockOut(game);
  waitOutQuiet(game);
  tapPad(BUTTON.down);
  tapPad(BUTTON.down);
  assert.strictEqual(page.focused, end.select);
  tapPad(BUTTON.a);
  assert.deepStrictEqual([heard.choices, heard.quits], [1, 0]);
});

test('watching the ending puts the end screen away until it is over, then brings it back where it was left', () => {
  const game = openScreens();
  const { flight, page, end, heard, tick } = game;
  knockOut(game);
  waitOutQuiet(game);
  const { match } = flight;
  end.watch.click();
  assert.deepStrictEqual([end.dialog.open, Boolean(flight.replay)], [false, true]);
  tick({ KeyP: true });
  assert.strictEqual(flight.paused, false);
  flight.replay = null;
  tick();
  assert.deepStrictEqual([end.dialog.open, flight.match], [true, match]);
  assert.strictEqual(page.focused, end.watch);
  assert.deepStrictEqual(heard.winners, [0]);
});

test('the end screen says who won and how', () => {
  const names = ['Djox', 'Rajs'];
  assert.deepStrictEqual(describeResult({ winner: 1, by: 'ko' }, names), { title: 'Rajs wins', detail: 'By knockout.' });
  assert.deepStrictEqual(describeResult({ winner: 0, by: 'time' }, names), { title: 'Djox wins', detail: 'Time is up, with more health left.' });
  assert.deepStrictEqual(describeResult({ winner: null, by: 'time' }, names), { title: 'Draw', detail: 'Time is up, with equal health.' });
  assert.deepStrictEqual(describeResult({ winner: null, by: 'ko' }, names), { title: 'Draw', detail: 'Double knockout.' });
});

// everyone's input is always there
const LINK = Object.freeze({ own: 0, exchange: input => [input, IDLE_INPUT], check: () => {} });

test('online the pause dialog does not stop the match and offers only to resume or leave', () => {
  const { flight, page, pause, heard, tick, tapPad } = openScreens({ link: LINK });
  tick({ KeyP: true });
  const { tick: before } = flight.match;
  tick();
  assert.deepStrictEqual([pause.dialog.open, flight.match.tick], [true, before + 1]);
  tapPad(BUTTON.down);
  assert.strictEqual(page.focused, pause.quit);
  tapPad(BUTTON.down);
  assert.strictEqual(page.focused, pause.resume);
  pause.quit.click();
  assert.strictEqual(heard.quits, 1);
});

test('online Rematch asks the others instead of starting one, and says who wants it', () => {
  const game = openScreens({ link: LINK });
  knockOut(game);
  waitOutQuiet(game);
  const { match } = game.flight;
  game.end.rematch.click();
  game.tick();
  assert.deepStrictEqual([game.heard.rematches, game.flight.match === match, game.end.dialog.open], [1, true, true]);
  assert.strictEqual(game.end.party.textContent, 'Someone wants a rematch.');
});

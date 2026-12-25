// The pause and end screens of the 3D match: two modal dialogs, worked by mouse, keyboard and
// gamepad. Which one is up follows from the flight: over, paused or neither, as while its ending is
// seen again.

import { createMenuReader, readScroll, wantsToPause } from '../input/readInput.js';
import { pickChampion } from '../sim/teams.js';
import { hasEnded, restartFlight, switchTraining, watchEnding } from './flight.js';
import { pickWinLine } from './talk.js';

const PRESSING_KEYS = Object.freeze(['Space', 'Enter', 'NumpadEnter']);    // those that press a button
const QUIET_TICKS = 18;    // for this long the end screen does not take presses: they may be meant for the fight
const SCROLL_STEP = 16;    // pixels a tick with the stick all the way over

const listNames = names => names.join(', ').replace(/, ([^,]*)$/, ' and $1');

// names: of all the fighters, one side after the other; own: the index of the player's
function pickTitle(winner, names, own) {
  if (winner === null) return 'Draw';
  if (names.length === 2) return `${names[winner]} wins`;
  return winner === Number(own >= names.length / 2) ? 'Your team wins' : 'The other team wins';
}

export function describeResult({ winner, by }, names, own = 0) {
  const isDraw = winner === null, size = names.length / 2;
  const title = pickTitle(winner, names, own);
  if (size > 1 && !isDraw) {
    const winners = listNames(names.slice(winner * size, (winner + 1) * size));
    return { title, detail: `${winners}, ${by === 'ko' ? 'by knockout' : 'with more health left as time ran out'}.` };
  }
  if (by === 'ko') return { title, detail: isDraw ? 'Double knockout.' : 'By knockout.' };
  return { title, detail: isDraw ? 'Time is up, with equal health.' : 'Time is up, with more health left.' };
}

// elements: pause { dialog, resume, restart, select, quit, practice, online, training, dummy, modes } and
// end { dialog, heading, detail, line, party, rematch, watch, select, quit }. training is a checkbox, practice the
// line it stands in, dummy the group that holds the radio buttons in modes, online a note and party a status line.
// actions: quit(), chooseFighters(), toggleMusic(), useUpKeys() for the keys that closed a screen, and
// announce(match, line), line being what the winner says, or null, showMoves() of those the player has before them, and for an online match
// askRematch() and describeRematch(), who another match waits for
export function createMatchScreens(elements, actions) {
  const readPad = createMenuReader();
  let flight = null, names = [], isBlocked = true, shown = null, announced = null;
  let quietTicks = 0;

  const {
    resume: resumeButton, restart: restartButton, select: selectButton, quit: quitButton, training, dummy, modes,
    practice, online,
  } = elements.pause;
  const pauseControls = [resumeButton, restartButton, selectButton, quitButton, training, ...modes];
  const endControls = [elements.end.rematch, elements.end.watch, elements.end.select, elements.end.quit];

  // controls: all there are; listControls: those on screen now, which a gamepad goes through;
  // entry: the one focused as the screen comes up
  const createScreen = (dialog, controls, listControls, cancel, fill) =>
    ({ dialog, controls, listControls, cancel, fill, focused: 0, entry: 0 });
  const pauseScreen = createScreen(elements.pause.dialog, pauseControls, listPauseControls, resume, fillPause);
  const endScreen = createScreen(elements.end.dialog, endControls, () => endControls, actions.quit, fillEnd);

  // training is one against one
  const isTeamFight = () => names.length > 2;

  function listPauseControls() {
    if (flight.link) return [resumeButton, quitButton];
    const isAbsent = control => (isTeamFight() && control === training) || (!flight.match.isTraining && modes.includes(control));
    return pauseControls.filter(control => !isAbsent(control));
  }

  function fillPause() {
    const { isTraining } = flight.match, isOnline = Boolean(flight.link);
    restartButton.hidden = selectButton.hidden = isOnline;
    practice.hidden = isOnline || isTeamFight();
    online.hidden = !isOnline;
    quitButton.textContent = isOnline ? 'Leave' : 'Quit';
    training.checked = isTraining;
    dummy.hidden = !isTraining;
    modes.forEach(mode => { mode.checked = mode.value === flight.dummy; });
    actions.showMoves();
  }

  function fillEnd() {
    const { match } = flight;
    const { title, detail } = describeResult(match.result, names, flight.own);
    elements.end.heading.textContent = title;
    elements.end.detail.textContent = detail;
    const line = pickWinLine(flight.keys, pickChampion(match), flight.tape.seed);
    elements.end.line.textContent = line ? `${names[line.fighter]}: ${line.text}` : '';
    elements.end.party.textContent = '';
    elements.end.quit.textContent = flight.link ? 'Leave' : 'Title';
    if (announced !== match) actions.announce(match, line);
    announced = match;
  }

  // who has asked for another match changes while the end screen is up
  function tellParty() {
    if (shown !== endScreen || !flight.link) return;
    const words = actions.describeRematch();
    if (elements.end.party.textContent !== words) elements.end.party.textContent = words;
  }

  function pickScreen() {
    if (!flight || isBlocked || flight.replay) return null;
    if (hasEnded(flight)) return endScreen;
    return flight.paused ? pauseScreen : null;
  }

  function focusControl(screen, index) {
    screen.focused = index;
    screen.listControls()[index].focus();
  }

  // puts up the screen the flight asks for; one that is already up is left alone
  function show() {
    const wanted = pickScreen();
    if (wanted === shown) return;
    shown?.dialog.close();    // the browser puts the focus back where it was
    shown = wanted;
    quietTicks = shown === endScreen ? QUIET_TICKS : 0;
    if (!shown) return;
    shown.fill();             // before it opens, so that a screen reader hears it
    shown.dialog.showModal();
    focusControl(shown, shown.entry);
  }

  // a finished match has nothing to pause
  function pause() {
    if (!flight || hasEnded(flight)) return;
    flight.paused = true;
    show();
  }

  function resume() {
    flight.paused = false;
    actions.useUpKeys();
    show();
  }

  // the end screen comes back with the focus where it was left
  function watch() {
    endScreen.entry = endControls.indexOf(elements.end.watch);
    watchEnding(flight);
    actions.useUpKeys();
    show();
  }

  function rematch() {
    if (flight.link) actions.askRematch();
    else restart();
  }

  function restart() {
    endScreen.entry = 0;
    restartFlight(flight);
    actions.useUpKeys();
    show();
  }

  function moveFocus(screen, step) {
    const count = screen.listControls().length;
    focusControl(screen, (screen.focused + step + count) % count);
  }

  function changeTraining() {
    switchTraining(flight, training.checked);
    actions.useUpKeys();
    fillPause();
  }

  // only the buttons take the focus, so what stands below them is scrolled to
  function scroll({ dialog }, tilt) {
    if (tilt !== 0) dialog.scrollBy(0, tilt * SCROLL_STEP);
  }

  function steer(screen, asked, pressed) {
    if (asked.previous) moveFocus(screen, -1);
    if (asked.next) moveFocus(screen, 1);
    // A is also flying up, so it may still be meant for the fight
    if (asked.confirm && quietTicks === 0) screen.listControls()[screen.focused].click();
    // the dialog hears its own keys; this is for a P pressed with the focus outside it
    else if (screen === pauseScreen && (asked.pause || pressed.KeyP)) resume();
  }

  // once a tick, before the flight moves on
  function handle(pressed, pad) {
    const asked = readPad(pad);    // on every tick, so that a button already down is not taken for new
    if (quietTicks > 0) quietTicks--;
    tellParty();
    if (shown) {
      scroll(shown, readScroll(pad));
      steer(shown, asked, pressed);
    } else if (!isBlocked && (asked.pause || wantsToPause(pressed))) pause();
  }

  // a key held since before must not press or close anything by itself
  function isStray({ code, repeat }) {
    const isPressing = PRESSING_KEYS.includes(code);
    return repeat ? isPressing || code === 'Escape' : isPressing && quietTicks > 0;
  }

  // keys pressed inside a dialog are the page's, so the game does not hear them
  function hearKey(screen, event) {
    if (isStray(event)) event.preventDefault();
    if (event.repeat) return;
    if (event.code === 'KeyM') actions.toggleMusic();
    if (event.code === 'KeyP' && screen === pauseScreen) resume();
  }

  // a mouse button that punches may go down as the end screen comes up; detail is 0 for other clicks
  const unlessStrayClick = action => event => {
    if (event?.detail > 0 && quietTicks > 0) return;
    action();
  };

  function listen(screen) {
    screen.controls.forEach((control, i) => control.addEventListener('focus', () => { screen.focused = i; }));
    screen.dialog.addEventListener('keydown', event => hearKey(screen, event));
    screen.dialog.addEventListener('cancel', event => {
      event.preventDefault();
      screen.cancel();
    });
    // a browser may close a dialog on Escape without asking first
    screen.dialog.addEventListener('close', () => {
      if (shown === screen && !screen.dialog.open) screen.cancel();
    });
  }

  function close() {
    shown?.dialog.close();
    shown = null;
    flight = null;
  }

  // another stay in the 3D fight; nothing shows until it is said not to be blocked
  function open(nextFlight, nextNames) {
    close();
    flight = nextFlight;
    endScreen.entry = 0;
    names = nextNames;
    isBlocked = true;
  }

  // blocked: loading, an error or another panel is up in place of the fight
  function setBlocked(blocked) {
    isBlocked = blocked;
    show();
  }

  [pauseScreen, endScreen].forEach(listen);
  elements.pause.resume.addEventListener('click', resume);
  elements.pause.restart.addEventListener('click', restart);
  elements.pause.select.addEventListener('click', actions.chooseFighters);
  elements.pause.quit.addEventListener('click', actions.quit);
  elements.end.rematch.addEventListener('click', unlessStrayClick(rematch));
  elements.end.watch.addEventListener('click', unlessStrayClick(watch));
  elements.end.select.addEventListener('click', unlessStrayClick(actions.chooseFighters));
  elements.end.quit.addEventListener('click', unlessStrayClick(actions.quit));
  training.addEventListener('change', changeTraining);
  modes.forEach(mode => mode.addEventListener('change', () => { flight.dummy = mode.value; }));
  return { open, close, setBlocked, show, pause, handle };
}

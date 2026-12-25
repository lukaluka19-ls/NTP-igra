// The party screen: a modal dialog with the code to pass on, who is on which side, your fighter and, for the
// host, how the match is to be. Worked by mouse, keyboard and gamepad. It shows what party.js reads out and passes on
// what is asked.

import { createMenuReader, readScroll } from '../input/readInput.js';
import { isPlaying } from '../online/lobby.js';

const SCROLL_STEP = 16;    // pixels a tick with the stick all the way over
const PRESSING_KEYS = Object.freeze(['Space', 'Enter', 'NumpadEnter']);
const SIDE_NAMES = Object.freeze(['Side 1', 'Side 2']);

// writes only what has changed, or a screen reader would hear it again
function writeText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

// elements: dialog, status, code, link, copyCode, copyLink, sides, fighters, sizes and arenas ([{ key, input }], radio
// buttons), switchSide, ready, start, leave.
// actions: chooseFighter(key), chooseSize(size), chooseArena(key), changeSide(), setReady(isReady), start(), leave(), copy(field, button, tell),
// toggleMusic(), wake() on anything pressed, showMoves(key), nameFighter(key), nameSeat(seat)
export function createPartyScreen(elements, actions) {
  const { dialog, status, code, link, copyCode, copyLink, sides, fighters, sizes, arenas, switchSide, ready, start, leave } = elements;
  let shown = null, readPad = null, focused = null, isOpen = false;

  const listControls = () => [
    copyCode, copyLink, ...[...fighters, ...sizes, ...arenas].map(({ input }) => input), switchSide, ready, start, leave,
  ].filter(control => !control.hidden && !control.disabled);

  const nameSeats = seats => seats.map(actions.nameSeat).join(' and ');

  function describePlayer({ seat, fighter, isReady }) {
    const notes = [seat === shown.seat && 'you', seat === shown.hostSeat ? 'host' : isReady ? 'ready' : 'choosing'];
    return `${actions.nameSeat(seat)} (${notes.filter(Boolean).join(', ')}): ${actions.nameFighter(fighter)}`;
  }

  function listSide(team) {
    const { players, size } = shown.lobby;
    const names = players.filter(player => player.team === team).map(describePlayer);
    const empty = size === 1 ? 'Waiting for someone to join' : 'Computer, or whoever joins next';
    return [...names, ...Array.from({ length: size - names.length }, () => empty)];
  }

  function createSide(team) {
    const section = document.createElement('section'), heading = document.createElement('h3');
    const list = document.createElement('ul');
    heading.textContent = SIDE_NAMES[team];
    list.append(...listSide(team).map(text => {
      const item = document.createElement('li');
      item.textContent = text;
      return item;
    }));
    section.append(heading, list);
    return section;
  }

  const isSeated = () => shown.lobby.players.some(({ seat, team }) => seat === shown.seat && team !== null);

  // the host's to change
  function showChoice(radios, chosen) {
    radios.forEach(({ key, input }) => {
      input.checked = key === chosen;
      input.disabled = !shown.isHost;
    });
  }

  function describeWait() {
    const { lobby, isHost, canStart, unready } = shown;
    if (isPlaying(lobby)) return 'A match is on. You can join once it is over.';
    if (!isSeated() && lobby.players.length > 1) return 'There is no room in this match for you yet.';
    if (lobby.players.length < 2) return 'Send the code or the link to whoever you want to fight.';
    if (!isHost) return shown.mine.isReady ? 'Waiting for the host to start.' : 'Press Ready once you have chosen.';
    return canStart ? 'Everyone is ready. Press Start.' : `Waiting for ${nameSeats(unready)} to be ready.`;
  }

  function show(party) {
    shown = party;
    if (!isOpen) return;
    const { isHost, lobby, mine } = party;
    writeText(status, [party.notice, describeWait()].filter(Boolean).join(' '));
    code.value = party.name;
    link.value = party.url;
    sides.replaceChildren(createSide(0), createSide(1));
    fighters.forEach(({ key, input }) => { input.checked = key === mine.fighter; });
    showChoice(arenas, lobby.arena);
    showChoice(sizes, lobby.size);
    switchSide.hidden = !isSeated();
    ready.hidden = isHost;
    ready.setAttribute('aria-pressed', String(mine.isReady));
    writeText(ready, mine.isReady ? 'Ready ✓' : 'Ready');
    start.hidden = !isHost;
    // still to be reached, so that the line above can be read for why it does nothing
    start.setAttribute('aria-disabled', String(!party.canStart || isPlaying(lobby)));
    // a control that has just gone must not take the keyboard with it
    if (focused?.hidden) (isHost ? start : ready).focus();
  }

  function moveFocus(step) {
    const controls = listControls();
    const next = controls[(controls.indexOf(focused) + step + controls.length) % controls.length];
    next.focus();
    next.scrollIntoView({ block: 'nearest' });
  }

  // once a tick
  function handle(pad) {
    if (!isOpen) return;
    const asked = readPad(pad);    // on every tick, so that a button already down is not taken for new
    const tilt = readScroll(pad);
    if (tilt !== 0) dialog.scrollBy(0, tilt * SCROLL_STEP);
    if (asked.previous) moveFocus(-1);
    if (asked.next) moveFocus(1);
    if (asked.confirm) focused?.click();
  }

  // keys pressed inside a dialog are the page's, so the game does not hear them
  function hearKey(event) {
    actions.wake();
    if (event.repeat && PRESSING_KEYS.includes(event.code)) event.preventDefault();
    if (event.code === 'KeyM' && !event.repeat && event.target.type !== 'text') actions.toggleMusic();
  }

  function open(party) {
    isOpen = true;
    readPad = createMenuReader();
    copyCode.textContent = 'Copy code';
    copyLink.textContent = 'Copy link';
    dialog.showModal();
    show(party);
    actions.showMoves(party.mine.fighter);
    (party.isHost ? copyLink : fighters.find(({ input }) => input.checked)?.input ?? leave).focus();
  }

  function close() {
    isOpen = false;
    dialog.close();
  }

  const tell = words => writeText(status, words);
  dialog.addEventListener('focusin', event => { focused = event.target; });
  dialog.addEventListener('keydown', hearKey);
  dialog.addEventListener('pointerdown', actions.wake);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    actions.leave();
  });
  // a browser may close a dialog on Escape without asking first
  dialog.addEventListener('close', () => { if (isOpen && !dialog.open) actions.leave(); });
  copyCode.addEventListener('click', () => actions.copy(code, copyCode, tell));
  copyLink.addEventListener('click', () => actions.copy(link, copyLink, tell));
  fighters.forEach(({ key, input }) => input.addEventListener('change', () => {
    actions.chooseFighter(key);
    actions.showMoves(key);
  }));
  arenas.forEach(({ key, input }) => input.addEventListener('change', () => actions.chooseArena(key)));
  sizes.forEach(({ key, input }) => input.addEventListener('change', () => actions.chooseSize(key)));
  switchSide.addEventListener('click', actions.changeSide);
  ready.addEventListener('click', () => actions.setReady(!shown.mine.isReady));
  start.addEventListener('click', actions.start);
  leave.addEventListener('click', actions.leave);
  return { open, close, show, handle };
}

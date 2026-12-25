// The select screen of the 3D fight: a modal dialog with the fighters in a listbox and the arenas and how
// many fight on a side as radio buttons, worked by mouse, keyboard and gamepad. picking.js decides; this shows it and passes on
// what is asked.

import { KEYS } from '../input/bindings.js';
import { createGridReader } from '../input/readInput.js';
import { RANDOM, createPicking } from './picking.js';

const HEADINGS = Object.freeze({
  player: () => 'Choose your fighter',
  ally: ({ place, size }) => (size === 2 ? 'Choose your teammate' : `Choose teammate ${place} of ${size - 1}`),
  opponent: ({ place, size }) => (size === 1 ? 'Choose your opponent' : `Choose opponent ${place + 1} of ${size}`),
});
const ROLES = Object.freeze({ player: 'YOU', ally: 'ALLY', opponent: 'FOE' });
const DIRECTIONS = Object.freeze(['left', 'right', 'up', 'down']);

// the movement keys of the fight move the cursor, and Home and End jump to either end
const CURSOR_KEYS = Object.freeze({ left: KEYS.left, right: KEYS.right, up: KEYS.forward, down: KEYS.back, home: ['Home'], end: ['End'] });
const readDirection = code => Object.keys(CURSOR_KEYS).find(direction => CURSOR_KEYS[direction].includes(code));

const isActivation = code => code === 'Enter' || code === 'NumpadEnter' || code === 'Space';
const isShortcut = ({ ctrlKey, altKey, metaKey }) => Boolean(ctrlKey || altKey || metaKey);
// the radio buttons have their own use for the arrows
const isRadio = target => target?.type === 'radio';

// elements: dialog, heading, status, options (a button per fighter in roster order, then Random),
// arenas and sizes ([{ key, label, input }], a radio button each), sizeGroup, which holds the sizes, back, and picture and name of the preview.
// actions: start(keys), leave(), toggleMusic(), wake() on anything pressed, moved() when the cursor
// does, picked(fighter) or refused() after a pick, chooseArena(key), showMoves(key) of the fighter
// previewed, undefined for Random
export function createSelectScreen(elements, actions) {
  const { dialog, heading, status, options, arenas, sizes, sizeGroup, back, picture, name } = elements;
  // fighters: [{ key, name, picture, isPlayable, note }]
  let fighters = [], picking = null, readPad = null, isOnBack = false;

  const findFighter = key => fighters.find(fighter => fighter.key === key);
  const keyAt = index => fighters[index]?.key ?? RANDOM;

  function showPreview(index) {
    const fighter = fighters[index];
    picture.hidden = !fighter;
    if (fighter) picture.src = fighter.picture;
    name.textContent = fighter ? fighter.name : 'Random';
    actions.showMoves(fighter?.key);
  }

  function showOption(option, index, { cursor, count, chosen, picked }) {
    const roles = picked.filter(({ key }) => key === keyAt(index)).map(({ step }) => ROLES[step]);
    option.hidden = index >= count;
    option.tabIndex = index === cursor ? 0 : -1;
    option.autofocus = index === cursor;    // or opening the dialog focuses the first one
    option.setAttribute('aria-selected', String(keyAt(index) === chosen));
    option.setAttribute('data-role', [...new Set(roles)].join(' + '));
  }

  const nameKey = key => findFighter(key)?.name ?? 'Random';
  const nameSide = (picked, side) => picked.filter(each => each.side === side).map(({ key }) => nameKey(key)).join(', ');

  // who has been picked so far, and in a fight of one a side who is next
  function describePicked({ picked, size }) {
    if (picked.length === 0) return '';
    if (size === 1) return `You are ${nameSide(picked, 0)}. Now choose your opponent.`;
    const others = nameSide(picked, 1);
    return `Your side: ${nameSide(picked, 0)}.${others && ` Against: ${others}.`}`;
  }

  function show() {
    const state = picking.read();
    const { step, cursor } = state;
    heading.textContent = HEADINGS[step](state);
    status.textContent = describePicked(state);
    options.forEach((option, index) => showOption(option, index, state));
    showPreview(cursor);
  }

  // focus() alone leaves a button that is half on screen where it is
  function focusCursor() {
    const option = options[picking.read().cursor];
    option.focus();
    option.scrollIntoView({ block: 'nearest' });
  }

  function pointAt(index) {
    isOnBack = false;
    if (!picking || index === picking.read().cursor) return;
    picking.point(index);
    show();
    actions.moved();
  }

  function move(direction) {
    const before = picking.read().cursor;
    picking.move(direction);
    if (picking.read().cursor !== before) actions.moved();
    show();
    focusCursor();
  }

  function pick() {
    const fighter = fighters[picking.read().cursor];    // none for Random
    const { outcome, keys } = picking.pick();
    if (outcome === 'refused') {
      actions.refused();
      return;
    }
    actions.picked(fighter);
    if (outcome === 'fight') {
      actions.start(keys);
      return;
    }
    show();
    focusCursor();
  }

  function stepBack() {
    if (!picking.back()) {
      actions.leave();
      return;
    }
    show();
    status.textContent = heading.textContent;    // a changed heading alone is not read out
    focusCursor();
  }

  function check(radios, chosen) {
    for (const { key, input } of radios) input.checked = key === chosen;
  }

  // for the gamepad, which cannot reach the radio buttons: on to the next one
  function cycle(radios) {
    const next = radios[(radios.findIndex(({ input }) => input.checked) + 1) % radios.length];
    check(radios, next.key);
    return next;
  }

  function cycleArena() {
    const next = cycle(arenas);
    actions.chooseArena(next.key);
    status.textContent = `Arena: ${next.label}.`;
    actions.moved();
  }

  function chooseSize(size) {
    picking.resize(size);
    show();
  }

  function cycleSize() {
    if (sizeGroup.hidden) return;
    const next = cycle(sizes);
    chooseSize(next.key);
    focusCursor();
    status.textContent = `${next.label}. ${heading.textContent}.`;
    actions.moved();
  }

  // a second click of a double click would pick the opponent as well
  function click(index, event) {
    actions.wake();
    if (event?.detail > 1) return;
    pointAt(index);
    pick();
  }

  // keys pressed inside a dialog are the page's, so the game does not hear them
  function hearKey(event) {
    actions.wake();
    // a key held since the pick before must not pick again
    if (event.repeat && isActivation(event.code)) event.preventDefault();
    if (isShortcut(event)) return;
    if (event.code === 'KeyM' && !event.repeat) actions.toggleMusic();
    if (isRadio(event.target)) return;
    const direction = readDirection(event.code);
    if (!direction) return;
    event.preventDefault();    // the dialog must not scroll as well
    move(direction);
  }

  // once a tick
  function handle(pad) {
    if (!picking) return;
    const asked = readPad(pad);    // on every tick, so that a button already down is not taken for new
    if (asked.leave) actions.leave();
    else if (asked.back) stepBack();
    else if (asked.arena) cycleArena();
    else if (asked.size) cycleSize();
    else if (asked.confirm) {
      if (isOnBack) stepBack();
      else pick();
    } else DIRECTIONS.filter(direction => asked[direction]).forEach(move);
  }

  // roster: the fighters in the order of the options; previous: the last ones picked, your side and then the other;
  // arena: the key last chosen; isTraining: it is for training, which is one against one
  function open(roster, previous, arena, isTraining = false) {
    check(arenas, arena);
    check(sizes, previous.length / 2);
    sizeGroup.hidden = isTraining;
    fighters = roster;
    picking = createPicking(roster, previous);
    readPad = createGridReader();
    isOnBack = false;
    roster.forEach((fighter, index) => {
      options[index].setAttribute('aria-disabled', String(!fighter.isPlayable));
      options[index].setAttribute('data-note', fighter.note);
    });
    show();
    dialog.showModal();
    focusCursor();
  }

  function close() {
    picking = null;
    dialog.close();
  }

  options.forEach((option, index) => {
    option.addEventListener('focus', () => pointAt(index));
    option.addEventListener('click', event => click(index, event));
  });
  arenas.forEach(({ key, input }) => {
    input.addEventListener('focus', () => { isOnBack = false; });
    input.addEventListener('change', () => actions.chooseArena(key));
  });
  sizes.forEach(({ key, input }) => {
    input.addEventListener('focus', () => { isOnBack = false; });
    input.addEventListener('change', () => chooseSize(key));
  });
  back.addEventListener('focus', () => { isOnBack = true; });
  back.addEventListener('click', stepBack);
  dialog.addEventListener('keydown', hearKey);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    actions.leave();
  });
  // a browser may close a dialog on Escape without asking first
  dialog.addEventListener('close', () => { if (picking && !dialog.open) actions.leave(); });

  return { open, close, handle };
}

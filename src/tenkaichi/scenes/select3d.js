// The select screen of the 3D fight: who you are, who you face and where, chosen in a dialog over the
// 2D canvas. It loads no models, so moving through the fighters never stutters.

import { W, H } from '../../shared/constants/screen.js';
import { ctx } from '../../shared/utils/context.js';
import { app } from '../../shared/state/appState.js';
import { sfx } from '../../shared/engine/soundHandler.js';
import { voice } from '../../shared/engine/voiceHandler.js';
import { Music, toggleMusic, unlockMusic } from '../../shared/engine/musicHandler.js';
import { registerScene, changeScene } from '../../shared/scenes/registry.js';
import { stoneBackdrop } from '../../shared/utils/stoneBackdrop.js';
import { CHARS, playable } from '../../shared/state/roster.js';
import { state3d } from '../state3d.js';
import { findGamepad } from '../input/readInput.js';
import { ARENA_CHOICES } from '../view/arenas/arenaTable.js';
import { COLUMNS } from './picking.js';
import { createSelectScreen } from './selectScreen.js';
import { createMoveLines } from './moveList.js';

const SIZE_CHOICES = Object.freeze([1, 2, 3].map(size => Object.freeze({ key: size, label: `${size} v ${size}` })));

const byId = id => document.getElementById(id);
const pictureOf = character => (character.head ? `images/heads/${character.head}` : `images/fighters/${character.file}`);
const noteOn = character => (playable(character) ? '' : character.enabled ? 'Locked' : 'Soon');

const describeFighter = character => ({
  key: character.key,
  name: character.name,
  picture: pictureOf(character),
  isPlayable: Boolean(playable(character)),
  note: noteOn(character),
});

function createOption(label, picture) {
  const option = document.createElement('button');
  option.type = 'button';
  option.className = 'fighter';
  option.setAttribute('role', 'option');
  option.setAttribute('aria-describedby', 'select3dMoves');    // read out after the name
  const face = document.createElement(picture ? 'img' : 'b');
  if (picture) Object.assign(face, { src: picture, alt: '' });
  else {
    face.textContent = '?';
    face.setAttribute('aria-hidden', 'true');
  }
  const caption = document.createElement('span');
  caption.textContent = label;
  option.append(face, caption);
  return option;
}

function createOptions() {
  const options = [...CHARS.map(character => createOption(character.name, pictureOf(character))), createOption('Random')];
  byId('select3dFighters').append(...options);
  return options;
}

// group: the id of the fieldset; name: of the radio group, within which the arrows move
const createRadio = (group, name) => ({ key, label }) => {
  const caption = document.createElement('label');
  const input = document.createElement('input');
  Object.assign(input, { type: 'radio', value: key });
  input.setAttribute('name', name);
  caption.append(input, ` ${label}`);
  byId(group).append(caption);
  return { key, label, input };
};

function sayName(fighter) {
  sfx('lock');
  if (fighter) voice(fighter.key, fighter.name, 0.85, 0.3);
}

function startFight(keys) {
  state3d.keys = keys;
  changeScene('fight3d');
}

function showMoves(key) {
  const character = CHARS.find(fighter => fighter.key === key);    // none for Random
  byId('select3dMoves').replaceChildren(...(character ? createMoveLines(character) : []));
}

function createScreen() {
  const screen = createSelectScreen({
    dialog: byId('select3d'), heading: byId('select3dHeading'), status: byId('select3dStatus'),
    options: createOptions(), arenas: ARENA_CHOICES.map(createRadio('select3dArenas', 'arena3d')),
    sizes: SIZE_CHOICES.map(createRadio('select3dSizes', 'size3d')), sizeGroup: byId('select3dSizes'),
    back: byId('select3dBack'), picture: byId('select3dPicture'), name: byId('select3dName'),
  }, {
    start: startFight,
    leave: () => changeScene('title'),
    toggleMusic,
    wake: unlockMusic,
    moved: () => sfx('tick'),
    picked: sayName,
    refused: () => sfx('nope'),
    chooseArena: key => { state3d.arena = key; },
    showMoves,
  });
  byId('select3dFighters').style.gridTemplateColumns = `repeat(${COLUMNS}, minmax(0, 1fr))`;
  return screen;
}

let screen = null;    // built on first use, with a button per fighter

function enterSelect3d() {
  screen ??= createScreen();
  const { keys, isTraining } = state3d;
  // training is one against one: you and the first of the others
  const previous = isTraining ? [keys[0], keys[keys.length / 2]] : keys;
  screen.open(CHARS.map(describeFighter), previous, state3d.arena, isTraining);
  if (app.audioOn) Music.start('title');
  if (window.speechSynthesis) speechSynthesis.cancel();
  voice('choose', 'Choose your fighter');
}

function renderSelect3d() {
  ctx.drawImage(stoneBackdrop, 0, 0, W, H);
}

const isArenaChoice = asked => ARENA_CHOICES.some(({ key }) => key === asked);

// one, two or three a side, as &size= asks; the benchmark and training are one against one
function readSize(query) {
  const size = Number(query.get('size'));
  const isDuel = query.has('bench') || query.has('training');
  return !isDuel && SIZE_CHOICES.some(({ key }) => key === size) ? size : 1;
}

// what a ?3d address asks for: a named fighter or the benchmark go straight into the fight, in the
// arena named with &arena= and with as many a side as &size= says
export function openAddress3d(query) {
  const asked = query.get('3d');
  state3d.isTraining = query.has('training');
  state3d.isBench = query.has('bench');
  const arena = query.get('arena');
  if (isArenaChoice(arena)) state3d.arena = arena;
  state3d.keys = [asked || null, ...Array.from({ length: readSize(query) * 2 - 1 }, () => null)];
  changeScene(asked || query.has('bench') ? 'fight3d' : 'select3d');
}

registerScene('select3d', {
  enter: enterSelect3d,
  update: () => screen.handle(findGamepad()),
  render: renderSelect3d,
  leave: () => screen.close(),
});

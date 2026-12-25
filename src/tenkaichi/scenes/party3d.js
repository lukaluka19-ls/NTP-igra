// The scene of the party screen, over the same stone wall as the select. party.js has the party itself.

import { W, H } from '../../shared/constants/screen.js';
import { ctx } from '../../shared/utils/context.js';
import { app } from '../../shared/state/appState.js';
import { sfx } from '../../shared/engine/soundHandler.js';
import { voice } from '../../shared/engine/voiceHandler.js';
import { Music, toggleMusic, unlockMusic } from '../../shared/engine/musicHandler.js';
import { copyText } from '../../shared/overlays/copyText.js';
import { registerScene } from '../../shared/scenes/registry.js';
import { CHARS, playable } from '../../shared/state/roster.js';
import { stoneBackdrop } from '../../shared/utils/stoneBackdrop.js';
import { findGamepad } from '../input/readInput.js';
import {
  changeSide, chooseArena, chooseFighter, chooseSize, leaveParty, namePlayer, readParty, setReady, startMatch, tendParty, watchParty,
} from '../online/party.js';
import { SIZES } from '../online/lobby.js';
import { ARENA_CHOICES } from '../view/arenas/arenaTable.js';
import { createMoveLines } from './moveList.js';
import { createPartyScreen } from './partyScreen.js';

const byId = id => document.getElementById(id);
const pictureOf = character => (character.head ? `images/heads/${character.head}` : `images/fighters/${character.file}`);
const findCharacter = key => CHARS.find(character => character.key === key);

function createRadio(group, value) {
  const input = document.createElement('input');
  Object.assign(input, { type: 'radio', value });
  input.setAttribute('name', group);    // one group, so the arrows move within it
  return input;
}

function createFighterCard(character) {
  const card = document.createElement('label'), input = createRadio('partyFighter3d', character.key);
  const face = document.createElement('img'), name = document.createElement('span');
  Object.assign(face, { src: pictureOf(character), alt: '' });
  name.textContent = character.name;
  input.disabled = !playable(character);
  card.append(input, face, name);
  byId('party3dFighters').append(card);
  return { key: character.key, input };
}

// fieldset: the id of the one it goes in
const createChoice = (fieldset, group) => ({ key, label }) => {
  const caption = document.createElement('label'), input = createRadio(group, key);
  caption.append(input, ` ${label}`);
  byId(fieldset).append(caption);
  return { key, input };
};

function sayFighter(key) {
  const character = findCharacter(key);
  sfx('lock');
  voice(character.key, character.name, 0.85, 0.3);
}

const createScreen = () => createPartyScreen({
  dialog: byId('party3d'), status: byId('party3dStatus'), code: byId('party3dCode'), link: byId('party3dLink'),
  copyCode: byId('party3dCopyCode'), copyLink: byId('party3dCopyLink'), sides: byId('party3dSides'),
  fighters: CHARS.map(createFighterCard), arenas: ARENA_CHOICES.map(createChoice('party3dArenas', 'partyArena3d')),
  sizes: SIZES.map(size => ({ key: size, label: `${size} v ${size}` })).map(createChoice('party3dSizes', 'partySize3d')),
  switchSide: byId('party3dSwitch'),
  ready: byId('party3dReady'), start: byId('party3dStart'), leave: byId('party3dLeave'),
}, {
  chooseFighter: key => {
    sayFighter(key);
    chooseFighter(key);
  },
  chooseArena,
  chooseSize,
  changeSide,
  setReady,
  start: startMatch,
  leave: leaveParty,
  copy: copyText,
  toggleMusic,
  wake: unlockMusic,
  showMoves: key => byId('party3dMoves').replaceChildren(...createMoveLines(findCharacter(key))),
  nameFighter: key => findCharacter(key)?.name ?? '',
  nameSeat: namePlayer,
});

let screen = null;    // built on first use, with a card per fighter

function enterParty3d() {
  screen ??= createScreen();
  watchParty(() => screen.show(readParty()));
  screen.open(readParty());
  if (app.audioOn) Music.start('title');
}

registerScene('party3d', {
  enter: enterParty3d,
  update: () => {
    tendParty();
    screen.handle(findGamepad());
  },
  render: () => ctx.drawImage(stoneBackdrop, 0, 0, W, H),
  leave: () => {
    watchParty(() => {});
    screen.close();
  },
});

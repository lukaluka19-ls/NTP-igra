// Builds the roster from src/config/characters.js.

import { CHARACTERS } from '../../config/characters.js';
import { totalWins } from '../../state/savedState.js';

export const CHARS = [];

const CHAR_DEFAULTS = { signature: 'barbell', superAbility: 'placeholder', skin: '#e0ac80', gloves: '#151515', shorts: '#1e3a8a', trim: '#f5c518', locked: 0 };

function nameFromFile(path) {
  const name = path.split(/[\\/]/).pop().replace(/\.[^.]+$/, '').replace(/\(.*?\)/g, '').replace(/[_-]+/g, ' ').trim();
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function addCharacter(definition) {
  const character = Object.assign({}, CHAR_DEFAULTS, definition);
  character.name = definition.name || nameFromFile(definition.file || 'Fighter');
  character.key = character.name.toLowerCase().replace(/[^a-z0-9]/g, '');
  character.enabled = definition.enabled !== false;
  character.img = new Image();
  character.ok = false;
  character.img.onload = () => { character.ok = true; };
  character.img.src = definition.src || 'images/fighters/' + definition.file;
  // the head cut out of the photo, worn in the fight; the whole photo stays for the menus
  character.cutOk = false;
  if (definition.head) {
    character.cut = new Image();
    character.cut.onload = () => { character.cutOk = true; };
    character.cut.src = 'images/heads/' + definition.head;
  }
  CHARS.push(character);
}
(CHARACTERS).forEach(addCharacter);
export const isLocked = character => character.locked && totalWins < character.locked;
export const playable = character => character && character.enabled && !isLocked(character);

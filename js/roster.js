'use strict';
// ============================================================
//  ROSTER  (built from characters.js)
// ============================================================
const CHARS = [];
const CHAR_DEFAULTS = { signature: 'barbell', skin: '#e0ac80', gloves: '#151515', shorts: '#1e3a8a', trim: '#f5c518', locked: 0 };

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
  character.img.src = definition.src || definition.file;
  CHARS.push(character);
}
(window.CHARACTERS || []).forEach(addCharacter);

const isLocked = character => character.locked && totalWins < character.locked;
const playable = character => character && character.enabled && !isLocked(character);

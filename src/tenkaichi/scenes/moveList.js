// A fighter's signature and super as the select and pause screens say them.

import { signatureTextsOf, superTextsOf } from '../../shared/config/moveTexts.js';
import { ABILITY_LINES } from '../abilities/descriptions.js';

function listMoves(character) {
  const { signature, superAbility } = character;
  const own = { slot: 'Signature', name: signatureTextsOf(character).name, line: ABILITY_LINES[signature] };
  const full = { slot: 'Super', name: superTextsOf(character).name, line: ABILITY_LINES[superAbility] };
  return signature === superAbility ? [{ ...own, slot: 'Signature and super' }] : [own, full];
}

function createLine({ slot, name, line }) {
  const paragraph = document.createElement('p');
  const title = document.createElement('b');
  title.textContent = `${slot} · ${name}`;
  paragraph.append(title, ` ${line}`);
  return paragraph;
}

export const createMoveLines = character => listMoves(character).map(createLine);

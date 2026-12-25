import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { MOVE_TEXTS, signatureTextsOf, superTextsOf } from '../src/shared/config/moveTexts.js';
import { CHARACTERS } from '../src/shared/config/characters.js';

const MOVES = path.join(import.meta.dirname, '..', 'src', 'classic', 'entities', 'fighters', 'signatures');
const REGISTRATION = /registerSignature\('([^']+)'/g;

function readRegisteredKeys(file) {
  const keys = [...fs.readFileSync(path.join(MOVES, file), 'utf8').matchAll(REGISTRATION)].map(([, key]) => key);
  assert.ok(keys.length, `${file} registers no move this test can read`);
  return keys;
}

const listRegisteredKeys = () => fs.readdirSync(MOVES).filter(file => file !== 'registry.js').flatMap(readRegisteredKeys);
const listWithoutTexts = keys => keys.filter(key => !Object.hasOwn(MOVE_TEXTS, key));

test('every registered move and every move of a fighter has its texts', () => {
  const fought = CHARACTERS.flatMap(({ signature, superAbility }) => [signature, superAbility ?? 'placeholder']);
  assert.deepStrictEqual(listWithoutTexts([...listRegisteredKeys(), ...fought]), []);
});

test("a fighter's lookups give the texts of their own moves", () => {
  for (const character of CHARACTERS) {
    assert.strictEqual(signatureTextsOf(character), MOVE_TEXTS[character.signature]);
    assert.strictEqual(superTextsOf(character), MOVE_TEXTS[character.superAbility ?? 'placeholder']);
  }
});

test('an unknown key falls back to the barbell and the stand-in super', () => {
  const unknown = { signature: 'nothing', superAbility: 'nothing' };
  assert.strictEqual(signatureTextsOf(unknown), MOVE_TEXTS.barbell);
  assert.strictEqual(superTextsOf(unknown), MOVE_TEXTS.placeholder);
});

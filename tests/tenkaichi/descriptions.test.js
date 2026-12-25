import test from 'node:test';
import assert from 'node:assert';
import { ABILITY_LINES } from '../../src/tenkaichi/abilities/descriptions.js';
import { ABILITY_RULES } from '../../src/tenkaichi/abilities/rules.js';
import { CHARACTERS } from '../../src/shared/config/characters.js';

test('every signature and super has a line saying what it does in 3D', () => {
  const worn = CHARACTERS.flatMap(({ signature, superAbility }) => [signature, superAbility]);
  const keys = [...new Set([...Object.keys(ABILITY_RULES), ...worn])];
  assert.deepStrictEqual(keys.filter(key => !ABILITY_LINES[key]), []);
});

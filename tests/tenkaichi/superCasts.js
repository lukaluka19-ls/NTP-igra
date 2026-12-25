// How often the computer gets a super off: many matches for each fighter, so the roster is split over
// cpu-supers-1.test.js and cpu-supers-2.test.js, which run beside each other.

import test from 'node:test';
import assert from 'node:assert';
import { CHARACTERS } from '../../src/shared/config/characters.js';
import { createCpu } from '../../src/tenkaichi/sim/cpu.js';
import { createMatch, step } from '../../src/tenkaichi/sim/match.js';
import { scatterRocks } from '../../src/tenkaichi/sim/rocks.js';

const PARTS = 2;
const SEEDS = Array.from({ length: 100 }, (_, i) => i + 1);    // enough for a share to mean something

// a match of two computers of the same fighter, and how often supers were cast in it
function countSupers(seed, abilities) {
  const match = createMatch({ keys: ['djox', 'rajs'], seed, abilities: [abilities, abilities], arena: { rocks: scatterRocks(seed) } });
  const cpus = [createCpu(seed * 2), createCpu(seed * 2 + 1)];
  let casts = 0;
  while (!match.result) {
    step(match, cpus.map((cpu, i) => cpu(match, i)));
    casts += match.fighters.filter(({ state, stateTicks }) => state === 'super' && stateTicks === 0).length;
  }
  return casts;
}

// part: 1 for the first share of the roster, and so on
export function testSupers(part) {
  CHARACTERS.filter((_, i) => i % PARTS === part - 1).forEach(({ signature, superAbility }) => {
    test(`the computer gets ${superAbility} off, at least twice in five matches`, () => {
      const casts = SEEDS.reduce((sum, seed) => sum + countSupers(seed, { signature, super: superAbility }), 0);
      const share = casts / (2 * SEEDS.length);    // for each fighter in each match
      assert.ok(share >= 0.4, `${share.toFixed(2)} a match`);
    });
  });
}

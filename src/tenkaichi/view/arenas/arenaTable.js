// Every arena of the 3D fight. The rules are the same in all of them: a flat round ground with the
// sim's rocks on it. An arena only changes what that looks like.
//
// label: its name on the select screen. files: what build() needs loaded, by name.
// prepare(), where there is one: does ahead, without holding the page up, what would slow build() down
// build(files): { scene, follow(point), floorAt(x, z), animate(seconds), setDetail(level), dispose() }
// cover(files): how the rocks look, for createRockViews
// dust: the colour of what is stirred up off its ground, [red, green, blue]

import { RIVER_FILES, buildRiver } from './river.js';
import { createRockCover } from './rockCover.js';
import { buildRooftop, prepareRooftop } from './rooftop.js';
import { createDomeCover } from './domeCover.js';

export const ARENAS = Object.freeze({
  river: Object.freeze({
    label: 'River', files: RIVER_FILES, build: buildRiver, cover: createRockCover, dust: Object.freeze([0.74, 0.65, 0.47]),
  }),
  rooftop: Object.freeze({
    label: 'Rooftop city', files: Object.freeze({}), prepare: prepareRooftop, build: buildRooftop, cover: createDomeCover,
    dust: Object.freeze([0.64, 0.6, 0.66]),
  }),
});

export const DEFAULT_ARENA = 'river', RANDOM_ARENA = 'random';

// what can be asked for on the select screen
export const ARENA_CHOICES = Object.freeze([
  ...Object.entries(ARENAS).map(([key, { label }]) => Object.freeze({ key, label })),
  Object.freeze({ key: RANDOM_ARENA, label: 'Random' }),
]);

// the key of the arena to fight in. random: a number from 0 up to 1
export function pickArena(choice, random = Math.random) {
  const keys = Object.keys(ARENAS);
  if (choice === RANDOM_ARENA) return keys[Math.floor(random() * keys.length)];
  return keys.includes(choice) ? choice : DEFAULT_ARENA;
}

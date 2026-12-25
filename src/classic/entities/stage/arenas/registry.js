// The places a fight can happen. Each other file in this folder registers one; common.js helps paint them.

// { name, sky(b, w, h, moonAlpha), far(b, w, h), near(b, w, h), floor(b, w, h),
//   fog: 'r,g,b', floorLines: colour of the perspective lines, embers: rate, torches?: () => [[x, y]],
//   tile?(column, row): colour of a floor tile, for a floor that scrolls (floorTiles.js),
//   roof?: true when a ceiling hides the moon, so Gari's fatality breaks through it }
export const ARENAS = {};
export function registerArena(key, arena) { ARENAS[key] = arena; }
export const arenaOf = key => ARENAS[key] || ARENAS.temple;

export const isArena = key => typeof key === 'string' && Object.hasOwn(ARENAS, key);

// a random one, never the same twice in a row
export function pickArena(previous) {
  const keys = Object.keys(ARENAS).filter(key => key !== previous);
  return keys[Math.random() * keys.length | 0];
}

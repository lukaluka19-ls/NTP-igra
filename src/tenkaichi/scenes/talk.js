// What the two sides of a 3D fight say: a line each in the entrance, and the winner's once it is won.

import { WINS } from '../../shared/config/rivalries.js';
import { createRandom } from '../sim/random.js';
import { banterOf } from '../../shared/state/banter.js';

// the same seed always picks the same lines
function createChooser(seed) {
  const random = createRandom(seed);
  return list => list[Math.floor(random() * list.length)];
}

// keys: of all the fighters, one side after the other; the first of each side speaks for it. Returns
// [{ side, fighter, text, clip }] in speaking order, fighter being the index of who says it.
// The other side is put first, so that in a pairing with no talk of its own they open and step up first
export function pickTalk(keys, seed) {
  const size = keys.length / 2;
  return banterOf([keys[size], keys[0]], createChooser(seed)).map(line => {
    const side = 1 - line.side;
    return { ...line, side, fighter: side * size };
  });
}

// { side, fighter, text, clip } of the one who stands for the winners, an index, or null for a draw or one
// with nothing to say
export function pickWinLine(keys, champion, seed) {
  const lines = champion === null ? null : WINS[keys[champion]];
  if (!lines) return null;
  const side = Number(champion >= keys.length / 2);
  return { side, fighter: champion, text: createChooser(seed)(lines), clip: `${keys[champion]}_beat` };
}

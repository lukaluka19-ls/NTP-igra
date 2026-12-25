// What the two of a 3D fight say: a line each in the entrance, and the winner's once it is won.

import { WINS } from '../../shared/config/rivalries.js';
import { createRandom } from '../sim/random.js';
import { banterOf } from '../../shared/state/banter.js';

// the same seed always picks the same lines
function createChooser(seed) {
  const random = createRandom(seed);
  return list => list[Math.floor(random() * list.length)];
}

// keys: [you, opponent]. Returns [{ side, text, clip }] in speaking order, side being the fighter's index.
// The opponent is put first, so that in a pairing with no talk of its own they open and step up first
export function pickTalk([player, opponent], seed) {
  return banterOf([opponent, player], createChooser(seed)).map(line => ({ ...line, side: 1 - line.side }));
}

// { side, text, clip } of the winner, or null for a draw or one with nothing to say
export function pickWinLine(keys, winner, seed) {
  const lines = winner === null ? null : WINS[keys[winner]];
  if (!lines) return null;
  return { side: winner, text: createChooser(seed)(lines), clip: `${keys[winner]}_beat` };
}

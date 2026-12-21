'use strict';
// Signature move: book.

registerSignature('book', {
  name: 'HISTORY BOOK', shout: 'HISTORY LESSON!', voice: 'History lesson!', fatal: 'Rocket uppercut', desc: 'Throws the HISTORY book.',
  ranged: true,
  update(fighter, opponent) {
    throwAt(fighter, 14, 'book', opponent);
    return fighter.t >= 30;
  },
  pose: fighter => fighter.t < 14 ? POSES.windBack : POSES.throwFwd,
  drawProp(fighter, hands) { if (fighter.t < 14) drawBook(hands.front[0], hands.front[1], -fighter.facing * 0.5, 0.9); },
});

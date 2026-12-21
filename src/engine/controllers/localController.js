'use strict';
// The person at the keyboard. A network peer would be another controller.

// a controller = { isHuman, read(fighter, opponent) -> input object shaped like BLANK }
const localController = {
  isHuman: true,
  read: () => readLocal(G.phase === 'finish'),
};

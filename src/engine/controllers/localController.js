// The person at the keyboard. A network peer would be another controller.

import { G } from '../../state/gameState.js';
import { readLocal } from '../InputHandler.js';

// a controller = { isHuman, read(fighter, opponent) -> input object shaped like BLANK }
export const localController = {
  isHuman: true,
  read: () => readLocal(G.phase === 'finish'),
};

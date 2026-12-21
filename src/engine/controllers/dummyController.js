// The training dummy: stands, blocks, jumps or attacks, whichever mode is picked.

import { BLANK } from '../../config/controls.js';
import { G } from '../../state/gameState.js';
import { createCpuController } from './cpuController.js';

const threatened = opponent => ['attack', 'sig'].includes(opponent.state) || G.projectiles.some(p => p.owner === opponent);

// back is held only against a threat, or the dummy would walk away
function block(fighter, opponent, extra) {
  if (!threatened(opponent)) return { ...BLANK, ...extra };
  return { ...BLANK, ...extra, [opponent.x > fighter.x ? 'left' : 'right']: true };
}

export const DUMMY_MODES = [
  { label: 'STANDS', read: () => BLANK },
  { label: 'BLOCKS', read: (fighter, opponent) => block(fighter, opponent) },
  { label: 'BLOCKS LOW', read: (fighter, opponent) => block(fighter, opponent, { down: true }) },
  { label: 'JUMPS', read: () => ({ ...BLANK, up: G.frame % 60 === 0, tUp: G.frame % 60 === 0 }) },
  { label: 'PUNCHES', read: () => ({ ...BLANK, lp: G.frame % 45 === 0 }) },
  { label: 'FIGHTS BACK', read: (fighter, opponent, cpu) => cpu.read(fighter, opponent) },
];

export function createDummyController() {
  const cpu = createCpuController();
  return { isHuman: false, read: (fighter, opponent) => DUMMY_MODES[G.dummyMode].read(fighter, opponent, cpu) };
}

// A person, here or at the other end of a network. nextFrame() returns what they did this step.
//
// a controller = { isHuman, isLocal, read(fighter, opponent) -> input object shaped like BLANK,
//                  typed() -> letters typed this step, wantsRematch() }

import { G } from '../../state/gameState.js';

// during FINISH HIM the punch keys are letters for typing the name, so only clicks punch
function toControls(frame, clicksOnly) {
  const { left, right, up, down, heal, burst, tLeft, tRight, tDown, tUp } = frame;
  const lp = frame.lp || (!clicksOnly && frame.keyLp);
  const rp = frame.rp || (!clicksOnly && frame.keyRp);
  return { left, right, up, down, lp, rp, heal, burst, tLeft, tRight, tDown, tUp };
}

export function createHumanController(nextFrame, { isLocal }) {
  return {
    isHuman: true,
    isLocal,
    read: () => toControls(nextFrame(), G.phase === 'finish'),
    typed: () => nextFrame().typed,
    wantsRematch: () => nextFrame().rematch,
  };
}

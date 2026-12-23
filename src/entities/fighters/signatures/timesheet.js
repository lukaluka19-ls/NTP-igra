// Vladimir's super: a fine for the missing timesheet, shot at the opponent as a 5000 dinar bill.

import { POSES } from '../../../constants/poses.js';
import { G } from '../../../state/gameState.js';
import { sfx } from '../../../engine/soundHandler.js';
import { registerSignature, throwAt } from './registry.js';
import { ring } from '../../effects/particles.js';
import { drawBill } from '../../props/staticProps.js';

const FIRE = 28, LAST_FRAME = 48;

registerSignature('timesheet', {
  name: 'TIMESHEET PENALTIES', shout: 'TIMESHEET PENALTIES!', voice: 'Timesheet penalties!',
  desc: 'Shoots a 5000 dinar bill at you. Huge hit, knocks down. Jump it or block it.',
  ranged: true, shoutSize: 38,
  update(fighter, opponent) {
    if (fighter.t < FIRE && fighter.t % 7 === 0) sfx('type');
    if (throwAt(fighter, FIRE, 'bill', opponent)) {
      sfx('blast');
      ring(fighter.limbWorld('fHand'), 10, 8, 16, '#cdb8e0');
      G.shake = Math.max(G.shake, 8);
    }
    return fighter.t >= LAST_FRAME;
  },
  pose: fighter => fighter.t < FIRE ? POSES.foos : POSES.throwFwd,
  drawProp(fighter, hands) {
    if (fighter.t < FIRE) drawBill(hands.front[0] + fighter.facing * 20, hands.front[1], 0, 0.8, 0.8);
  },
});

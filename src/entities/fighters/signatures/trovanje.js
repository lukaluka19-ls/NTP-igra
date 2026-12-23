// Vladimir's signature: spits toxic fluid. The poison keeps draining health after it lands (burn in constants/moves.js).

import { POSES } from '../../../constants/poses.js';
import { sfx } from '../../../engine/soundHandler.js';
import { registerSignature, throwAt } from './registry.js';
import { drawPoisonDrop } from '../../props/staticProps.js';

const SPIT = 24, LAST_FRAME = 42;
const LEAN_BACK = { ...POSES.idle, tA: -18 }, LEAN_IN = { ...POSES.idle, tA: 26 };

registerSignature('trovanje', {
  fatality: 'bill',
  name: 'TROVANJE', shout: 'TROVANJE!', voice: 'Trovanje!', fatal: 'A giant 5000 dinar bill flattens you.',
  desc: 'Spits toxic fluid at you. The poison drains health for 2.5 s. Block it to stay clean.',
  ranged: true, shoutStyle: 'green',
  update(fighter, opponent) {
    if (fighter.t < SPIT && fighter.t % 8 === 0) sfx('glug');
    if (throwAt(fighter, SPIT, 'poison', opponent)) sfx('squish');
    return fighter.t >= LAST_FRAME;
  },
  pose: fighter => fighter.t < SPIT - 4 ? LEAN_BACK : LEAN_IN,
  // it gathers at his mouth
  drawProp(fighter) {
    if (fighter.t >= SPIT) return;
    const [x, y] = fighter.limbWorld('head');
    drawPoisonDrop(x + fighter.facing * 24, y + 16, fighter.facing > 0 ? 0 : Math.PI, 0.2 + fighter.t / SPIT * 0.5);
  },
});

// Neven's signature: a fan of three Azure DevOps tickets, thrown one after another.

import { POSES } from '../../../constants/poses.js';
import { G } from '../../../state/gameState.js';
import { sfx } from '../../../engine/soundHandler.js';
import { registerSignature } from './registry.js';
import { spawnProj } from '../../projectiles/projectiles.js';
import { drawTicket } from '../../props/staticProps.js';

// frame of each throw and how much it climbs, so the three spread out
const THROWS = [[14, -5], [22, -2.5], [30, 0.5]], LAST_FRAME = 44;

function update(fighter, opponent) {
  const toss = THROWS.find(([frame]) => frame === fighter.t);
  if (toss) {
    spawnProj(fighter, 'ticket', opponent);
    G.projectiles[G.projectiles.length - 1].vy = toss[1];
    sfx('whoosh');
  }
  return fighter.t >= LAST_FRAME;
}

const left = fighter => THROWS.filter(([frame]) => frame > fighter.t).length;

registerSignature('tickets', {
  fatality: 'padel',
  name: 'TICKET STORM', shout: 'ASSIGNED TO YOU!', voice: 'Assigned to you!', fatal: 'A padel serve so hard it cuts you in half.',
  desc: 'Throws three Azure DevOps tickets in a fan.',
  ranged: true,
  update,
  pose: fighter => ((fighter.t + 6) % 8 < 4 ? POSES.windBack : POSES.throwFwd),
  // the tickets still in his hand
  drawProp(fighter, hands) {
    for (let i = 0; i < left(fighter); i++) drawTicket(hands.front[0] + i * 3, hands.front[1] - 8 - i * 4, -fighter.facing * (0.2 + i * 0.15), 0.8 * fighter.scale);
  },
});

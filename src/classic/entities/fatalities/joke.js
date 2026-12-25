// Fatality: Saki tells a joke and the opponent's head pops.

import { JOKES } from '../../config/jokes.js';
import { W } from '../../../shared/constants/screen.js';
import { POSES } from '../../constants/poses.js';
import { voice } from '../../../shared/engine/voiceHandler.js';
import { G } from '../../state/gameState.js';
import { showerConfetti } from '../effects/particles.js';
import { posed } from '../fighters/fighterAnimation.js';
import { mkText } from '../../../shared/utils/text.js';
import { registerFatality, popHead } from './registry.js';

const SETUP = 10, PUNCHLINE = 150, POP = 270, COLLAPSE = POP + 35;

function collapse(loser, facing) {
  loser.setState('fall');
  Object.assign(loser, { vy: -8, vx: facing * 3, juggles: 9 });
}

// the frame counter differs from fight to fight but matches on both sides of an online match
const pickJoke = () => JOKES[G.frame % JOKES.length];

function jokeFatality(fatality, facing) {
  const { t, w: comedian, l: loser } = fatality;
  const key = comedian.char.key;
  if (t === SETUP) {
    fatality.joke = pickJoke();
    voice(key + '_fatality', fatality.joke[0], 0.9, 0.9);
  }
  if (t === PUNCHLINE) voice(key + '_punchline', fatality.joke[1], 0.9, 0.9);
  if (t === POP) { popHead(loser, facing); showerConfetti(loser.x); }
  if (t === COLLAPSE) collapse(loser, facing);
}

function drawJoke({ t, joke }) {
  if (!joke) return;
  const [setup, punchline] = joke;
  if (t < PUNCHLINE) mkText(setup.toUpperCase(), W / 2, 185, 38, 'white');
  else if (t < POP + 40) mkText(punchline.toUpperCase(), W / 2, 185, 44, 'gold');
}

registerFatality('joke', {
  update: jokeFatality,
  pose(fatality) {
    if (fatality.t < POP + 20) return POSES.point;
    return posed('win', { bob: -Math.abs(Math.sin(G.frame * 0.3)) * 10 });
  },
  drawScreen: drawJoke,
  announceAt: POP + 45,
  length: POP + 190,
});

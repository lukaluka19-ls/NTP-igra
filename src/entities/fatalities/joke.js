// Fatality: Saki tells a joke and the opponent's head pops.

import { W } from '../../constants/game.js';
import { POSES } from '../../constants/poses.js';
import { sfx } from '../../engine/soundHandler.js';
import { voice } from '../../engine/voiceHandler.js';
import { G } from '../../state/gameState.js';
import { sparks, bleed, showerConfetti } from '../effects/particles.js';
import { posed } from '../fighters/fighterAnimation.js';
import { mkText } from '../overlays/text.js';
import { registerFatality } from './registry.js';

const SETUP = 10, PUNCHLINE = 150, POP = 270, COLLAPSE = POP + 35;

function popHead(loser, facing) {
  const head = loser.toWorld(loser.sk.head);
  loser.headless = true;
  loser.ko = true;
  Object.assign(G, { shake: 30, flash: 0.8, flashColor: '#fff', hitstop: 8 });
  sfx('blast');
  sfx('squish');
  sparks(head, '#ffcc00', 60, 16);
  bleed(head, 25, facing);
  bleed(head, 25, -facing);
  showerConfetti(loser.x);
}

function collapse(loser, facing) {
  loser.setState('fall');
  Object.assign(loser, { vy: -8, vx: facing * 3, juggles: 9 });
}

function jokeFatality(fatality, facing) {
  const { t, w: comedian, l: loser } = fatality;
  const key = comedian.char.key;
  if (t === SETUP) voice(key + '_fatality', 'Why do programmers prefer dark mode?', 0.9, 0.9);
  if (t === PUNCHLINE) voice(key + '_punchline', 'Because light attracts bugs.', 0.9, 0.9);
  if (t === POP) popHead(loser, facing);
  if (t === COLLAPSE) collapse(loser, facing);
}

function drawJoke({ t }) {
  if (t >= SETUP && t < PUNCHLINE) mkText('WHY DO PROGRAMMERS PREFER DARK MODE?', W / 2, 185, 38, 'white');
  if (t >= PUNCHLINE && t < POP + 40) mkText('BECAUSE LIGHT ATTRACTS BUGS.', W / 2, 185, 44, 'gold');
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

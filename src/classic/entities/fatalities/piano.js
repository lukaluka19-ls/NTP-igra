// Fatality: Kofi drops a piano on the opponent.

import { GROUND } from '../../constants/stage.js';
import { POSES } from '../../constants/poses.js';
import { rnd } from '../../../shared/utils/math.js';
import { G } from '../../state/gameState.js';
import { sfx } from '../../../shared/engine/soundHandler.js';
import { voice } from '../../../shared/engine/voiceHandler.js';
import { posed } from '../fighters/fighterAnimation.js';
import { registerFatality } from './registry.js';
import { popText, bleed, puffDust } from '../effects/particles.js';
import { drawPiano } from '../props/staticProps.js';

const DROP_AT = 40, SIZE = 1.35;

function scatterKeys(x) {
  for (let i = 0; i < 26; i++) {
    const white = i % 3 !== 0;
    G.effects.push({ type: 'plate', x: x + rnd(-120, 120), y: GROUND - 40, vx: rnd(-9, 9), vy: rnd(-14, -4), rot: 0, vr: rnd(-0.4, 0.4), w: white ? 9 : 6, h: white ? 28 : 18, life: 110, max: 110, color: white ? '#f7f3ea' : '#111111' });
  }
}

function crush(piano, loser) {
  piano.y = GROUND + 6;
  piano.rot = 0;
  piano.bounce = 10;
  G.fat.hit = true;
  loser.squashT = 0.1;
  loser.ko = true;
  Object.assign(G, { shake: 36, flash: 0.6, flashColor: '#fff', hitstop: 8 });
  sfx('crash');
  sfx('heavy');
  sfx('squish');
  puffDust(34, loser.x, 180);
  scatterKeys(loser.x);
  bleed([loser.x, GROUND - 20], 26, 1);
  bleed([loser.x, GROUND - 20], 26, -1);
  popText(loser.x, GROUND - 400, 'PLONK!', 70, 'gold', 90);
}

function dropPiano(piano, loser) {
  piano.vy += 1.4;
  piano.y += piano.vy;
  piano.rot *= 0.95;
  if (piano.y >= GROUND + 6) crush(piano, loser);
}

function bouncePiano(piano) {
  piano.bounce--;
  piano.y = GROUND + 6 - Math.sin(piano.bounce / 10 * Math.PI) * 14;
}

function pianoFatality(fatality) {
  const { t, w: winner, l: loser } = fatality;
  if (t === 10) {
    voice(winner.char.key + '_special', 'Grand finale!', 0.9, 0.5);
    popText(winner.x, GROUND - 380, 'GRAND FINALE...', 46, 'gold', 80);
  }
  if (t === DROP_AT) {
    fatality.obj = { x: loser.x, y: -420, vy: 5, rot: 0.3 };
    sfx('bigwhoosh');
  }
  const piano = fatality.obj;
  if (piano && !fatality.hit) dropPiano(piano, loser);
  if (piano && fatality.hit && piano.bounce > 0) bouncePiano(piano);
}

registerFatality('piano', {
  update: pianoFatality,
  pose(fatality) {
    if (!fatality.hit) return POSES.point;
    return posed('win', { bob: -Math.abs(Math.sin(G.frame * 0.12)) * 8 });
  },
  draw: piano => drawPiano(piano.x, piano.y, piano.rot, SIZE),
});
